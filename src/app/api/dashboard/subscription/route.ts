import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const paymentSubmissionSchema = z.object({
  transactionId: z.string().min(4, 'Transaction ID must be at least 4 characters'),
  paymentMethod: z.enum(['bkash', 'nagad']),
  amount: z.number().min(1, 'Amount must be greater than zero'),
});

// GET: Retrieve doctor subscription status and billing history
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true, sms_balance: true },
    });

    if (!docProfile) {
      return NextResponse.json({
        status: 'no_subscription',
        message: 'No doctor profile found. Awaiting profile verification approval.',
      });
    }

    const doctorProfileId = docProfile.id;
    const rlsPrisma = getPrismaWithRls({ ...payload, doctorId: doctorProfileId });

    // Fetch subscription details
    let subscription = await prisma.subscriptions.findUnique({
      where: { doctor_id: doctorProfileId },
      include: {
        subscription_payments: {
          orderBy: { created_at: 'desc' },
        },
      },
    });

    // If no subscription exists yet, create one now with a trial.
    if (!subscription) {
      const plan = await prisma.subscription_plans.findFirst();
      if (plan) {
        const trialStart = new Date();
        const trialEnd = new Date(trialStart.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
        subscription = await prisma.subscriptions.create({
          data: {
            doctor_id: doctorProfileId,
            plan_id: plan.id,
            status: 'active',
            current_period_start: trialStart,
            current_period_end: trialEnd,
          },
          include: {
            subscription_payments: true,
          },
        });
      }
    }

    if (!subscription) {
      return NextResponse.json({
        status: 'no_subscription',
        message: 'No subscription plan found. Awaiting profile verification approval.',
      });
    }

    // Determine status relative to current timestamp
    let currentStatus = subscription.status;
    const now = new Date();
    
    // 10-day grace period
    const gracePeriodDays = 10;
    const gracePeriodEnd = new Date(subscription.current_period_end.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);
    
    // Automatically enforce expiry if current date has passed gracePeriodEnd
    if (now > gracePeriodEnd && currentStatus !== 'read_only') {
      await rlsPrisma.subscriptions.update({
        where: { id: subscription.id },
        data: { status: 'read_only' },
      });
      currentStatus = 'read_only';
    }

    const trialDaysLeft = Math.max(
      0,
      Math.ceil((subscription.current_period_end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    );
    
    const isGracePeriod = currentStatus !== 'read_only' && now > subscription.current_period_end && now <= gracePeriodEnd;
    const graceDaysLeft = isGracePeriod ? Math.max(0, Math.ceil((gracePeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : 0;

    return NextResponse.json({
      subscription: {
        id: subscription.id,
        status: currentStatus,
        planType: 'monthly',
        trialStart: subscription.current_period_start.toISOString(),
        trialEnd: subscription.current_period_end.toISOString(),
        currentPeriodEnd: subscription.current_period_end.toISOString(),
        trialDaysLeft,
        isGracePeriod,
        graceDaysLeft,
        smsBalance: docProfile.sms_balance ?? 0,
      },
      payments: subscription.subscription_payments.map((p: any) => ({
        id: p.id,
        transactionId: p.transaction_id,
        paymentDate: p.payment_period_start.toISOString(), // mapped to payment_date
        paymentMethod: p.payment_method,
        amount: Number(p.amount),
        verifiedAt: p.verified_at ? p.verified_at.toISOString() : null,
      })),
    });
  } catch (error) {
    console.error('GET subscription error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST: Submit a subscription payment proof for verification
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const result = paymentSubmissionSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { transactionId, paymentMethod, amount } = result.data;
    
    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true },
    });

    if (!docProfile) {
      return NextResponse.json(
        { error: 'No doctor profile found.' },
        { status: 404 }
      );
    }

    const doctorProfileId = docProfile.id;
    const rlsPrisma = getPrismaWithRls({ ...payload, doctorId: doctorProfileId });

    // Verify subscription exists
    const subscription = await rlsPrisma.subscriptions.findUnique({
      where: { doctor_id: doctorProfileId },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: 'No subscription record found. Verification must be approved first.' },
        { status: 400 }
      );
    }

    // Check for duplicate transaction id
    const existingPayment = await rlsPrisma.subscription_payments.findFirst({
      where: { transaction_id: transactionId },
    });
    if (existingPayment) {
      return NextResponse.json(
        { error: 'A payment with this Transaction ID has already been submitted.' },
        { status: 409 }
      );
    }

    const nextPeriodStart = new Date();
    const nextPeriodEnd = new Date();
    nextPeriodEnd.setMonth(nextPeriodEnd.getMonth() + 1);

    // Create subscription payment record (awaiting super admin verification)
    const payment = await rlsPrisma.subscription_payments.create({
      data: {
        subscription_id: subscription.id,
        doctor_id: doctorProfileId,
        transaction_id: transactionId,
        payment_period_start: nextPeriodStart,
        payment_period_end: nextPeriodEnd,
        payment_method: paymentMethod as any,
        amount: amount,
        expected_amount: amount,
        status: 'pending',
      },
    });

    return NextResponse.json({
      message: 'Payment details submitted successfully. Super admin will review and approve.',
      paymentId: payment.id,
    }, { status: 201 });
  } catch (error) {
    console.error('POST subscription payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}