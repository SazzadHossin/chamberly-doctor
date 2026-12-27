import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { checkStaffPermission } from '@/lib/check-permission';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!(await checkStaffPermission(payload, 'can_manage_billing'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage subscriptions and billing' }, { status: 403 });
    }

    const { tenantId, planType, periodEnd, customSms } = await request.json();
    
    if (!tenantId || !planType || !periodEnd) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Find the requested plan
    let plan = await prisma.subscription_plans.findUnique({
      where: { code: planType }
    });

    if (!plan) {
      // Fallback: create the plan if it doesn't exist (useful for dev/testing)
      const isTrial = planType.toLowerCase() === 'trial';
      plan = await prisma.subscription_plans.create({
        data: {
          code: planType,
          name: planType.replace(/_/g, ' ').toUpperCase(),
          monthly_price: isTrial ? 0 : 500, // DB constraint now allows 0
          max_chambers: isTrial ? 1 : 5,
          max_assistants: isTrial ? 1 : 5
        }
      });
    }

    const endDate = new Date(periodEnd);
    
    // Status logic
    let status: 'active' | 'read_only' = 'active';
    if (planType.toLowerCase() === 'trial' || endDate < new Date()) {
       if (endDate < new Date()) {
           status = 'read_only';
       }
    }

    const dp = await prisma.doctor_profiles.findUnique({ where: { user_id: tenantId } });
    if (!dp) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    // Upsert subscription
    await prisma.subscriptions.upsert({
      where: { doctor_id: dp.id },
      update: {
        plan_id: plan.id,
        current_period_end: endDate,
        status,
        updated_at: new Date()
      },
      create: {
        doctor_id: dp.id,
        plan_id: plan.id,
        status,
        current_period_start: new Date(),
        current_period_end: endDate,
      }
    });

    if (customSms !== undefined) {
      await prisma.doctor_profiles.update({
        where: { user_id: tenantId },
        data: { sms_balance: Number(customSms) }
      });
    }

    // Log the action
    await prisma.audit_logs.create({
      data: {
        user_id: payload.userId,
        action: 'manual_subscription_update',
        entity: 'subscription',
        entity_id: plan.id,
        payload: { target: dp.id, plan: planType, ends: periodEnd },
        ip_address: '127.0.0.1'
      }
    });

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('Manual subscription error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
