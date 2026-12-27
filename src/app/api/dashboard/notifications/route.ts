import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDhakaDateBoundaries } from '@/lib/date-utils';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'doctor' && payload.role !== 'assistant')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorId: string | null = null;
    if (payload.role === 'assistant') {
      const assistant = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true },
      });
      effectiveDoctorId = assistant?.doctor_id || null;
    } else if (payload.role === 'doctor') {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      effectiveDoctorId = docProfile?.id || null;
    }

    if (!effectiveDoctorId) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const now = new Date();
    const { todayStart, todayEnd } = getDhakaDateBoundaries(now);

    let allowedChambers: string[] = [];
    if (payload.role === 'assistant') {
      const { getAssistantAllowedChambers } = await import('@/lib/check-permission');
      allowedChambers = await getAssistantAllowedChambers(payload.userId, effectiveDoctorId);
      if (allowedChambers.length === 0) {
        return NextResponse.json({ notifications: [], unreadCount: 0 });
      }
    }

    const billingWhere: any = {
      doctor_id: effectiveDoctorId,
      collected_at: { gte: todayStart, lte: todayEnd },
    };
    const apptWhere: any = {
      doctor_id: effectiveDoctorId,
      appointment_date: { gte: todayStart, lte: todayEnd },
      status: { not: 'cancelled' },
    };

    if (payload.role === 'assistant') {
      billingWhere.chamber_id = { in: allowedChambers };
      apptWhere.chamber_id = { in: allowedChambers };
    }

    const [paymentsToday, appointmentsToday, docProfile, leavesToday] = await Promise.all([
      rlsPrisma.consultation_billings.findMany({
        where: billingWhere,
        select: { net_amount: true },
      }),
      rlsPrisma.appointments.findMany({
        where: apptWhere,
        select: { status: true },
      }),
      rlsPrisma.doctor_profiles.findUnique({
        where: { id: effectiveDoctorId },
        select: { sms_balance: true },
      }),
      rlsPrisma.doctor_leaves.findFirst({
        where: {
          doctor_id: effectiveDoctorId,
          start_date: { lte: todayEnd },
          end_date: { gte: todayStart },
        },
      }),
    ]);

    const revenueToday = paymentsToday.reduce((sum, p) => sum + Number(p.net_amount), 0);
    const totalToday = appointmentsToday.length;
    const pendingToday = appointmentsToday.filter((a) => a.status === 'scheduled').length;
    const completedToday = appointmentsToday.filter((a) => a.status === 'completed').length;

    const notifications: Array<{
      id: string;
      type: string;
      title: string;
      message: string;
      read_status: boolean;
      created_at: string;
    }> = [];

    // 1. Fee Collection Alert
    if (revenueToday > 0) {
      notifications.push({
        id: `rev-${now.toDateString()}`,
        type: 'payment_received',
        title: 'আজকের ফি কালেকশন (Fee Collection)',
        message: `আজকে মোট ৳${revenueToday.toLocaleString('bn-BD')} কালেকশন হয়েছে।`,
        read_status: false,
        created_at: now.toISOString(),
      });
    }

    // 2. Pending Queue Alert
    if (pendingToday > 0) {
      notifications.push({
        id: `pend-${now.toDateString()}`,
        type: 'your_turn_next',
        title: 'অপেক্ষমাণ রোগী (Pending Patients)',
        message: `আজকে চেম্বারে আরও ${pendingToday} জন রোগী লাইনে অপেক্ষমাণ আছেন।`,
        read_status: false,
        created_at: now.toISOString(),
      });
    }

    // 3. Today's Appointments Summary Alert
    if (totalToday > 0) {
      notifications.push({
        id: `app-${now.toDateString()}`,
        type: 'system',
        title: 'আজকের মোট সিরিয়াল (Total Serials)',
        message: `আজকে মোট ${totalToday} টি সিরিয়ালের মধ্যে ${completedToday} টি সম্পন্ন হয়েছে।`,
        read_status: false,
        created_at: now.toISOString(),
      });
    }

    // 4. SMS Quota Warning Alert (Only for doctor)
    if (payload.role === 'doctor' && docProfile && docProfile.sms_balance < 10) {
      notifications.push({
        id: `sms-${docProfile.sms_balance}`,
        type: 'system',
        title: 'SMS কোটা অ্যালার্ট (Low SMS Balance)',
        message: `আপনার অ্যাকাউন্টে মাত্র ${docProfile.sms_balance} টি SMS রয়েছে। দয়া করে রিচার্জ করুন।`,
        read_status: false,
        created_at: now.toISOString(),
      });
    }

    // 5. Doctor Leave Alert
    if (leavesToday) {
      notifications.push({
        id: `leave-${leavesToday.id}`,
        type: 'appointment_rescheduled',
        title: 'আজকের ছুটির শিডিউল (Leave Notice)',
        message: `আজকে ডাক্তারের ছুটির শিডিউল অন করা আছে।`,
        read_status: false,
        created_at: now.toISOString(),
      });
    }

    return NextResponse.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read_status).length,
    });
  } catch (error) {
    console.error('GET dashboard notifications error:', error);
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
}

export async function PATCH() {
  return NextResponse.json({ message: 'Notifications updated' });
}
