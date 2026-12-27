import { NextResponse } from 'next/server';
import { prisma } from './prisma';

export async function requireActiveSubscription(doctorId: string, allowReadOnly = false) {
  if (!doctorId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const subscription = await prisma.subscriptions.findUnique({
    where: { doctor_id: doctorId },
  });

  if (!subscription) {
    return null; // Might be in setup phase
  }

  const now = new Date();
  let currentStatus = subscription.status;

  // 10-day grace period
  const gracePeriodDays = 10;
  const gracePeriodEnd = new Date(subscription.current_period_end.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);

  if (now > gracePeriodEnd && currentStatus !== 'read_only') {
    await prisma.subscriptions.updateMany({
      where: { 
        id: subscription.id,
        status: { not: 'read_only' }
      },
      data: { status: 'read_only' },
    });
    currentStatus = 'read_only';
  }

  if (currentStatus === 'read_only' && !allowReadOnly) {
    return NextResponse.json({ 
      error: 'Subscription expired or in read-only mode', 
      code: 'SUBSCRIPTION_EXPIRED' 
    }, { status: 403 });
  }

  return null; // Active or trial
}
