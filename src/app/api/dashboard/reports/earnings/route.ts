import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDhakaRangeFromStrings, toDhakaDateString } from '@/lib/date-utils';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'doctor' && payload.role !== 'assistant')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rlsPrisma = getPrismaWithRls(payload);
    const { searchParams } = new URL(request.url);
    const dateFrom = searchParams.get('from');
    const dateTo = searchParams.get('to');
    const doctorIdParam = searchParams.get('doctorId');

    let effectiveDoctorId = payload.userId;

    let allowedChamberIds: string[] | null = null;
    if (payload.role === 'doctor') {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true }
      });
      effectiveDoctorId = docProfile?.id || '';
    } else if (payload.role === 'assistant') {
      const assistantRows = await rlsPrisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId, can_view_reports: true },
        select: { doctor_id: true, chamber_id: true },
      });
      if (assistantRows.length === 0) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
      }
      effectiveDoctorId = assistantRows[0].doctor_id;
      allowedChamberIds = assistantRows.map((r) => r.chamber_id);
    }

    const where: any = {
      doctor_id: effectiveDoctorId,
      payment_status: 'paid', // Only count paid billings for earnings
    };

    if (allowedChamberIds) {
      where.chamber_id = { in: allowedChamberIds };
    }

    if (dateFrom || dateTo) {
      const { timestamptzFilter } = getDhakaRangeFromStrings(dateFrom, dateTo);
      if (timestamptzFilter) {
        where.created_at = timestamptzFilter;
      }
    }

    const [allPayments, recentPayments] = await Promise.all([
      rlsPrisma.consultation_billings.findMany({
        where,
        select: {
          net_amount: true,
          consultation_fee: true,
          payment_method: true,
          collected_at: true,
          created_at: true,
        },
        orderBy: { created_at: 'asc' }
      }),
      rlsPrisma.consultation_billings.findMany({
        where,
        include: {
          appointments: {
            include: {
              chambers: { select: { name: true } },
              patient_profiles: { select: { full_name: true } }
            }
          }
        },
        orderBy: { created_at: 'desc' },
        take: 100, // Limit table data to prevent massive JSON payloads
      })
    ]);

    // Aggregate data
    let totalEarnings = 0;
    const methodBreakdown: Record<string, number> = {};
    const dailyEarnings: Record<string, number> = {};

    allPayments.forEach((payment: any) => {
      const amt = Number(payment.net_amount || payment.consultation_fee || 0);
      totalEarnings += amt;
      
      const method = (payment.payment_method || 'cash').toLowerCase();
      methodBreakdown[method] = (methodBreakdown[method] || 0) + amt;

      const txDate = payment.collected_at || payment.created_at;
      const dateStr = txDate ? toDhakaDateString(txDate) : '';
      if (dateStr) {
        dailyEarnings[dateStr] = (dailyEarnings[dateStr] || 0) + amt;
      }
    });

    const chartData = Object.keys(dailyEarnings).sort().map(date => ({
      date,
      amount: dailyEarnings[date]
    }));

    return NextResponse.json({
      summary: {
        total: totalEarnings,
        breakdown: methodBreakdown
      },
      chart: chartData,
      payments: recentPayments
    });

  } catch (error) {
    console.error('Fetch Earnings Report Error:', error);
    return NextResponse.json({ error: 'Internal Server Error', message: error instanceof Error ? error.message : 'Unknown' }, { status: 500 });
  }
}

