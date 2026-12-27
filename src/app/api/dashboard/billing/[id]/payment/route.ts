import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { executeWithRetry } from '@/lib/retry';
import { requireActiveSubscription } from '@/lib/subscription-guard';

// ─── POST: Record a payment for a billing record ──────────────────────────
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    let effectiveDoctorId: string | null = null;
    let canCollect = true;

    if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      effectiveDoctorId = docProfile?.id || null;
    } else if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true, can_collect_billing: true },
      });
      if (assistant) {
        effectiveDoctorId = assistant.doctor_id;
        canCollect = assistant.can_collect_billing;
      }
    }

    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor context not found' }, { status: 404 });
    }

    const rlsPrisma = getPrismaWithRls({ ...payload, doctorId: effectiveDoctorId });

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    if (!canCollect) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
    }

    const { id } = await params; // billing id
    const body = await request.json();
    const { amount, paymentMethod, discount } = body;

    const payAmount = amount !== undefined ? Number(amount) : null;
    
    if (payAmount !== null && (isNaN(payAmount) || payAmount < 0)) {
      return NextResponse.json({ error: 'Amount must be a positive number' }, { status: 400 });
    }

    // Strictly match Prisma payment_method_type enum
    const validMethods = ['cash', 'bkash', 'nagad', 'bank'];
    const chosenMethod = (paymentMethod || 'cash').toLowerCase();
    const finalMethod = validMethods.includes(chosenMethod) ? chosenMethod : 'cash';

    // Verify billing belongs to this context
    const billing = await rlsPrisma.consultation_billings.findFirst({
      where: { id, doctor_id: effectiveDoctorId },
    });

    if (!billing) {
      return NextResponse.json({ error: 'Billing record not found' }, { status: 404 });
    }

    // ── Assistant chamber scoping ────────────────────────────────────────────
    if (payload.role === 'assistant') {
      const assistantPerms = await rlsPrisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId, doctor_id: effectiveDoctorId }
      });
      const allowedChambers = assistantPerms.map(p => p.chamber_id);

      if (!allowedChambers.includes(billing.chamber_id)) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions for this chamber' },
          { status: 403 }
        );
      }
    }

    if (billing.payment_status === 'paid' || billing.payment_status === 'voided') {
      return NextResponse.json(
        { error: `Billing is already ${billing.payment_status}` },
        { status: 409 }
      );
    }

    // Parse discount
    const finalDiscount = discount !== undefined ? Number(discount) : Number(billing.discount);
    if (isNaN(finalDiscount) || finalDiscount < 0 || finalDiscount > Number(billing.consultation_fee)) {
      return NextResponse.json({ error: 'Invalid discount amount' }, { status: 400 });
    }
    const finalTotal = Number(billing.consultation_fee) - finalDiscount;

    const newStatus = 'paid';

    const result = await executeWithRetry(async () => {
      return await rlsPrisma.$transaction(async (tx) => {
        // Re-verify the status inside the transaction to prevent concurrent double-spend race conditions
        const dbBilling = await tx.consultation_billings.findUnique({
          where: { id },
        });

        if (!dbBilling) {
          throw new Error('BILLING_NOT_FOUND');
        }

        if (dbBilling.payment_status === 'paid' || dbBilling.payment_status === 'voided') {
          throw new Error('BILLING_ALREADY_PAID');
        }

        // Update billing details
        const updatedBilling = await tx.consultation_billings.update({
          where: { id },
          data: {
            discount: finalDiscount,
            net_amount: finalTotal,
            payment_status: newStatus,
            payment_method: finalMethod as any,
            collected_by_user_id: payload.userId,
            collected_at: new Date(),
          },
        });

        return updatedBilling;
      }, {
        timeout: 10000,
        isolationLevel: 'Serializable',
      });
    });

    return NextResponse.json({
      message: `Payment recorded. Status updated to ${newStatus}.`,
      paymentId: result.id,
      newStatus,
      amountPaid: finalTotal,
      billingTotal: finalTotal,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'BILLING_NOT_FOUND') {
        return NextResponse.json({ error: 'Billing record not found' }, { status: 404 });
      }
      if (error.message === 'BILLING_ALREADY_PAID') {
        return NextResponse.json({ error: 'Billing is already PAID or VOIDED' }, { status: 409 });
      }
    }
    console.error('Record payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
