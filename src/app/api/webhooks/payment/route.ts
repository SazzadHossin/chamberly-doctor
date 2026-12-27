import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

/**
 * Payment Webhook Handler — Chamberly Doctor
 * 
 * Supports automated transaction confirmation from:
 * - bKash Merchant API (Execute Payment Webhook)
 * - Nagad Payment Verification
 * - SSLCommerz IPN (Instant Payment Notification)
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    // Limit rate to 30 webhook calls per minute
    if (await isRateLimited(ip, 'payment_webhook', 30, 60)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    // Verify webhook secret — REQUIRED for security
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error('[SECURITY ALERT] PAYMENT_WEBHOOK_SECRET is not configured on the server. Webhook rejected.');
      return NextResponse.json({ error: 'Webhook gateway misconfigured' }, { status: 500 });
    }

    const authHeader = request.headers.get('x-webhook-signature') ||
      request.headers.get('x-webhook-secret') ||
      request.headers.get('authorization');

    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader?.trim();

    if (!token || token !== webhookSecret) {
      return NextResponse.json({ error: 'Unauthorized webhook call: Invalid or missing secret' }, { status: 401 });
    }

    const body = await request.json();
    const { transactionId, status, provider, amount } = body;

    if (!transactionId) {
      return NextResponse.json({ error: 'transactionId is required' }, { status: 400 });
    }

    const isSuccess = status === 'COMPLETED' || status === 'SUCCESS' || status === 'VALID' || status === 'paid';

    if (!isSuccess) {
      return NextResponse.json({ message: 'Webhook received for non-successful status', transactionId });
    }

    // 1. Check if this transaction matches a doctor subscription payment
    const subPayment = await prisma.subscription_payments.findFirst({
      where: {
        transaction_id: { equals: transactionId.trim(), mode: 'insensitive' },
      },
      include: {
        subscriptions: true,
      },
    });

    if (subPayment) {
      await prisma.$transaction(async (tx) => {
        // Mark payment as completed
        await tx.subscription_payments.update({
          where: { id: subPayment.id },
          data: {
            status: 'completed',
            verified_at: new Date(),
          },
        });

        // Activate or extend subscription by 30 days
        const currentEnd = subPayment.subscriptions.current_period_end;
        const now = new Date();
        const baseDate = currentEnd > now ? currentEnd : now;
        const newPeriodEnd = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);

        await tx.subscriptions.update({
          where: { id: subPayment.subscription_id },
          data: {
            status: 'active',
            current_period_end: newPeriodEnd,
          },
        });
      });

      return NextResponse.json({
        success: true,
        message: 'Subscription payment verified and period extended',
        type: 'subscription',
        transactionId,
      });
    }

    // 2. Check if this transaction matches a consultation billing record
    const billing = await prisma.consultation_billings.findFirst({
      where: {
        id: transactionId, // or specific payment gateway ref
        payment_status: 'pending',
      },
    });

    if (billing) {
      await prisma.consultation_billings.update({
        where: { id: billing.id },
        data: {
          payment_status: 'paid',
          collected_at: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Consultation fee marked as paid',
        type: 'consultation_billing',
        transactionId,
      });
    }

    return NextResponse.json({
      received: true,
      message: 'Webhook processed; no pending record matched transaction ID',
      transactionId,
    });
  } catch (error) {
    console.error('[Payment Webhook Error]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
