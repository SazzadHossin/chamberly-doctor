import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { getDhakaRangeFromStrings } from '@/lib/date-utils';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorId = payload.userId; // Initialized to user_id, will be updated to profile ID for doctors
    let canCollect = true;

    if (payload.role === 'doctor') {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (docProfile) {
        effectiveDoctorId = docProfile.id;
      }
    } else if (payload.role === 'assistant') {
      const assistant = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId }
      });
      if (assistant) {
        effectiveDoctorId = assistant.doctor_id;
        canCollect = assistant.can_collect_billing;
      }
      if (!canCollect) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to access billing records' }, { status: 403 });
      }
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '25', 10);
    const paymentStatus = searchParams.get('payment_status');
    const dateFrom = searchParams.get('from');
    const dateTo = searchParams.get('to');
    const skip = (page - 1) * limit;

    // Strictly enforce session-bound doctor ID to prevent cross-doctor data leakage
    const where: Record<string, unknown> = {
      doctor_id: effectiveDoctorId,
    };

    // ── Assistant chamber scoping ────────────────────────────────────────────
    if (payload.role === 'assistant') {
      const assistantPerms = await rlsPrisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId, doctor_id: where.doctor_id as string }
      });
      const allowedChambers = assistantPerms.map(p => p.chamber_id);
      where.chamber_id = { in: allowedChambers };
    }

    if (paymentStatus && paymentStatus !== 'all') {
      where.payment_status = paymentStatus.toLowerCase();
    }

    if (dateFrom || dateTo) {
      const { timestamptzFilter } = getDhakaRangeFromStrings(dateFrom, dateTo);
      if (timestamptzFilter) {
        where.created_at = timestamptzFilter;
      }
    }

    const [billings, total, aggregate] = await Promise.all([
      rlsPrisma.consultation_billings.findMany({
        where,
        include: {
          appointments: {
            include: {
              patient_profiles: { select: { full_name: true } },
              queue_tokens: { select: { token_number: true } },
            },
          },
          chambers: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      rlsPrisma.consultation_billings.count({ where }),
      rlsPrisma.consultation_billings.aggregate({
        where,
        _sum: { net_amount: true, consultation_fee: true, discount: true },
      }),
    ]);

    // Aggregate by payment status for summary
    const paidAggregate = await rlsPrisma.consultation_billings.aggregate({
      where: { ...where, payment_status: 'paid' },
      _sum: { net_amount: true },
    });
    const pendingAggregate = await rlsPrisma.consultation_billings.aggregate({
      where: { ...where, payment_status: 'pending' },
      _sum: { net_amount: true },
    });

    return NextResponse.json({
      billings: billings.map((b) => {
        const appointment = b.appointments;
        return {
          id: b.id,
          patientNameEn: appointment?.patient_profiles?.full_name || null,
          patientNameBn: appointment?.patient_profiles?.full_name || null,
          chamberName: b.chambers?.name,
          tokenNumber: appointment?.queue_tokens?.token_number ?? null,
          slotTime: appointment?.appointment_date.toISOString(),
          fee: Number(b.consultation_fee),
          discount: Number(b.discount),
          total: Number(b.net_amount),
          paymentStatus: b.payment_status.toLowerCase(),
          invoiceSerial: null, // Removed in v1 schema
          invoiceIssuedAt: null, // Removed in v1 schema
          createdAt: b.created_at.toISOString(),
        };
      }),
      canCollect,
      summary: {
        totalRevenue: Number(aggregate._sum.net_amount ?? 0),
        totalFees: Number(aggregate._sum.consultation_fee ?? 0),
        totalDiscounts: Number(aggregate._sum.discount ?? 0),
        paid: Number(paidAggregate._sum.net_amount ?? 0),
        pending: Number(pendingAggregate._sum.net_amount ?? 0),
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Billing API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorId = payload.userId;
    let canCollect = true;

    if (payload.role === 'doctor') {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (docProfile) {
        effectiveDoctorId = docProfile.id;
      }
    } else if (payload.role === 'assistant') {
      const assistant = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId }
      });
      if (assistant) {
        effectiveDoctorId = assistant.doctor_id;
        canCollect = assistant.can_collect_billing;
      }
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    if (!canCollect) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const { appointmentId, consultationFee, discount, paymentMethod, amount } = body;

    if (!appointmentId) {
      return NextResponse.json({ error: 'appointmentId is required' }, { status: 400 });
    }

    const appt = await rlsPrisma.appointments.findUnique({
      where: { id: appointmentId },
      include: { chambers: true },
    });

    if (!appt) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    if (payload.role === 'doctor' && appt.doctor_id !== effectiveDoctorId) {
      return NextResponse.json({ error: 'Forbidden: You do not have permission to bill for this appointment' }, { status: 403 });
    }

    if (payload.role === 'assistant') {
      const perm = await rlsPrisma.assistant_permissions.findFirst({
        where: {
          assistant_user_id: payload.userId,
          chamber_id: appt.chamber_id,
          can_collect_billing: true,
        },
      });
      if (!perm) {
        return NextResponse.json({ error: 'Forbidden: You do not have billing responsibility for this chamber' }, { status: 403 });
      }
    }

    const fee = consultationFee !== undefined ? Number(consultationFee) : (
      appt.visit_type === 'follow_up'
        ? Number(appt.chambers?.followup_fee ?? 0)
        : Number(appt.chambers?.consultation_fee ?? 0)
    );

    const disc = discount !== undefined ? Number(discount) : 0;
    const net = amount !== undefined ? Number(amount) : Math.max(0, fee - disc);
    const method = paymentMethod || 'cash';

    const validMethods = ['cash', 'bkash', 'nagad', 'bank'];
    const finalMethod = validMethods.includes(method.toLowerCase()) ? method.toLowerCase() : 'cash';

    const billingRecord = await rlsPrisma.consultation_billings.upsert({
      where: { appointment_id: appointmentId },
      update: {
        consultation_fee: fee,
        discount: disc,
        net_amount: net,
        payment_method: finalMethod as any,
        payment_status: 'paid',
        collected_by_user_id: payload.userId,
        collected_at: new Date(),
      },
      create: {
        doctor_id: appt.doctor_id,
        chamber_id: appt.chamber_id,
        appointment_id: appt.id,
        patient_id: appt.patient_id,
        consultation_fee: fee,
        discount: disc,
        net_amount: net,
        payment_method: finalMethod as any,
        payment_status: 'paid',
        collected_by_user_id: payload.userId,
        collected_at: new Date(),
      },
    });

    return NextResponse.json({
      message: 'Payment collected & billing recorded successfully',
      billingId: billingRecord.id,
      newStatus: 'paid',
      amountPaid: net,
    }, { status: 201 });
  } catch (error) {
    console.error('Create/Record Billing API error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}
