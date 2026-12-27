import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { cookies } from 'next/headers';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_manage_billing) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to view or manage billing' },
          { status: 403 }
        );
      }
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending';
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {};
    if (status === 'pending') {
      whereClause.status = 'pending';
    } else if (status === 'all') {
      // no status filter
    }

    if (search) {
      whereClause.OR = [
        { transaction_id: { contains: search, mode: 'insensitive' } },
        {
          subscriptions: {
            doctor_profiles: {
              users_doctor_profiles_user_idTousers: {
                full_name: { contains: search, mode: 'insensitive' }
              }
            }
          }
        },
        {
          subscriptions: {
            doctor_profiles: {
              bmdc_reg_number: { contains: search, mode: 'insensitive' }
            }
          }
        }
      ];
    }

    const [total, dbPayments] = await Promise.all([
      prisma.subscription_payments.count({ where: whereClause }),
      prisma.subscription_payments.findMany({
        where: whereClause,
        include: {
          subscriptions: {
            include: {
              doctor_profiles: {
                include: {
                  users_doctor_profiles_user_idTousers: true
                }
              }
            }
          }
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      })
    ]);

    const payments = dbPayments.map(p => {
      const dp = p.subscriptions?.doctor_profiles;
      const user = dp?.users_doctor_profiles_user_idTousers;
      return {
        id: p.id,
        tenantId: user?.id || '',
        tenantNameEn: user?.full_name || 'Unknown',
        tenantNameBn: user?.full_name || 'Unknown',
        doctorDisplayEn: user?.full_name || 'Unknown',
        doctorDisplayBn: user?.full_name || 'Unknown',
        doctorCode: dp?.bmdc_reg_number || null,
        transactionId: p.transaction_id,
        paymentDate: p.created_at.toISOString(),
        paymentMethod: p.payment_method,
        amount: Number(p.amount),
        verifiedAt: p.verified_at ? p.verified_at.toISOString() : null,
        createdAt: p.created_at.toISOString(),
      };
    });

    return NextResponse.json({
      payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error: any) {
    console.error('Fetch payments error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_manage_billing) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to manage billing' },
          { status: 403 }
        );
      }
    }

    const { paymentId, action, planDuration } = await request.json();
    
    if (!paymentId || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const payment = await prisma.subscription_payments.findUnique({
      where: { id: paymentId },
      include: { subscriptions: true }
    });

    if (!payment) return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    if (payment.status !== 'pending') return NextResponse.json({ error: 'Payment is already processed' }, { status: 400 });

    if (action === 'reject') {
      await prisma.subscription_payments.update({
        where: { id: paymentId },
        data: {
          status: 'rejected',
          verified_by_admin_id: payload.userId,
          verified_at: new Date(),
        }
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'approve') {
      const days = planDuration === 'yearly' ? 365 : 30;
      
      const currentEnd = payment.subscriptions.current_period_end;
      const now = new Date();
      const baseDate = currentEnd > now ? currentEnd : now;
      
      const newEnd = new Date(baseDate);
      newEnd.setDate(newEnd.getDate() + days);

      await prisma.$transaction([
        prisma.subscription_payments.update({
          where: { id: paymentId },
          data: {
            status: 'approved',
            verified_by_admin_id: payload.userId,
            verified_at: new Date(),
          }
        }),
        prisma.subscriptions.update({
          where: { id: payment.subscription_id },
          data: {
            current_period_end: newEnd,
            status: 'active',
            updated_at: new Date()
          }
        }),
        prisma.doctor_profiles.update({
          where: { id: payment.subscriptions.doctor_id },
          data: {
            verification_status: 'approved',
            verified_at: new Date(),
            verified_by_admin_id: payload.userId,
          }
        })
      ]);

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Process payment error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}