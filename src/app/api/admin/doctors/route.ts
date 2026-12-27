import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { getClientIp } from '@/lib/rate-limit';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const statusFilter = searchParams.get('status') || 'all';
    const limit = 10;
    const skip = (page - 1) * limit;

    const baseWhere: any = { 
      role: 'doctor',
      OR: [
        { doctor_profiles_doctor_profiles_user_idTousers: { deleted_at: null } },
        { doctor_profiles_doctor_profiles_user_idTousers: null }
      ]
    };

    if (statusFilter === 'active') {
      baseWhere.is_active = true;
      baseWhere.doctor_profiles_doctor_profiles_user_idTousers = { verification_status: 'approved', deleted_at: null };
    } else if (statusFilter === 'pending') {
      baseWhere.is_active = true;
      baseWhere.doctor_profiles_doctor_profiles_user_idTousers = { verification_status: 'pending', deleted_at: null };
    } else if (statusFilter === 'suspended') {
      delete baseWhere.is_active;
      baseWhere.OR = [
        { is_active: false, doctor_profiles_doctor_profiles_user_idTousers: { deleted_at: null } },
        { doctor_profiles_doctor_profiles_user_idTousers: { verification_status: 'rejected', deleted_at: null } }
      ];
    } else if (statusFilter === 'deleted') {
      baseWhere.is_active = false;
      baseWhere.doctor_profiles_doctor_profiles_user_idTousers = { deleted_at: { not: null } };
      // Override the general OR clause so we actually return deleted ones
      delete baseWhere.OR;
    }

    const total = await prisma.users.count({ where: baseWhere });

    const [all, active, pending, suspended] = await Promise.all([
      prisma.users.count({ where: { role: 'doctor', OR: [{ doctor_profiles_doctor_profiles_user_idTousers: { deleted_at: null } }, { doctor_profiles_doctor_profiles_user_idTousers: null }] } }),
      prisma.users.count({ where: { role: 'doctor', is_active: true, doctor_profiles_doctor_profiles_user_idTousers: { verification_status: 'approved', deleted_at: null } } }),
      prisma.users.count({ where: { role: 'doctor', is_active: true, doctor_profiles_doctor_profiles_user_idTousers: { verification_status: 'pending', deleted_at: null } } }),
      prisma.users.count({
        where: {
          role: 'doctor',
          OR: [
            { is_active: false, doctor_profiles_doctor_profiles_user_idTousers: { deleted_at: null } },
            { doctor_profiles_doctor_profiles_user_idTousers: { verification_status: 'rejected', deleted_at: null } }
          ]
        }
      }),
    ]);

    const users = await prisma.users.findMany({
      where: baseWhere,
      skip,
      take: limit,
      include: {
        doctor_profiles_doctor_profiles_user_idTousers: {
          include: {
            specialties: true,
            subscriptions: {
              include: {
                subscription_plans: true
              }
            },
            chambers: {
              select: { id: true }
            }
          }
        },
        appointments: {
          select: { id: true }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    const tenants = users.map(u => {
      const dp = u.doctor_profiles_doctor_profiles_user_idTousers;
      
      let status = 'not_onboarded';
      if (dp) {
        if (dp.verification_status === 'rejected') status = 'suspended';
        else if (!u.is_active) status = 'suspended';
        else if (dp.verification_status === 'approved') status = 'active';
        else status = 'pending';
      }

      let subscriptionInfo = null;
      if (dp?.subscriptions) {
        subscriptionInfo = {
          status: dp.subscriptions.status,
          planType: dp.subscriptions.subscription_plans.code,
          currentPeriodEnd: dp.subscriptions.current_period_end.toISOString(),
        };
      }

      return {
        tenantId: u.id,
        type: 'doctor',
        status,
        owner: {
          nameEn: u.full_name,
          nameBn: u.full_name,
          phone: u.mobile,
          email: u.email,
        },
        doctor: dp ? {
          userId: u.id,
          email: u.email,
          phone: u.mobile,
          slug: null,
          specialty: dp.specialties?.name || null,
          bmdcNumber: dp.bmdc_reg_number,
          experience: null,
          education: dp.degrees,
          isOnboarded: true,
          profilePictureUrl: null,
          fullName: u.full_name,
        } : null,
        totalAppointments: u.appointments.length,
        stats: {
          totalChambers: dp?.chambers?.length || 0
        },
        subscription: subscriptionInfo,
      };
    });

    return NextResponse.json({
      tenants,
      stats: { all, active, pending, suspended, deleted: all - (active + pending + suspended) },
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
    });

  } catch (error) {
    console.error('List doctors API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { tenantId, action } = await request.json();
    if (!tenantId || !action) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

    const dp = await prisma.doctor_profiles.findUnique({
      where: { user_id: tenantId }
    });

    await prisma.$transaction(async (tx) => {
      if (action === 'approve') {
        await tx.users.update({ where: { id: tenantId }, data: { is_active: true } });
        if (dp) {
          await tx.doctor_profiles.update({
            where: { user_id: tenantId },
            data: { verification_status: 'approved', verified_by_admin_id: payload.userId, verified_at: new Date() }
          });
        }
      } else if (action === 'suspend') {
        // Suspend: deactivate user, mark verification as rejected, and revoke all active refresh tokens for immediate cut-off
        await tx.users.update({ where: { id: tenantId }, data: { is_active: false } });
        if (dp) {
          await tx.doctor_profiles.update({
            where: { user_id: tenantId },
            data: { verification_status: 'rejected' }
          });
        }
        await tx.refresh_tokens.updateMany({
          where: { user_id: tenantId },
          data: { is_revoked: true, updated_at: new Date() }
        });
      } else if (action === 'delete') {
        // Hard delete: remove all related records then the user in strict FK dependency order
        if (dp) {
          await tx.audit_logs.deleteMany({ where: { entity: 'doctor', entity_id: tenantId } });
          await tx.audit_logs.deleteMany({ where: { user_id: tenantId } });
          await tx.patient_dependents.deleteMany({ where: { primary_user_id: tenantId } });
          await tx.patient_profiles.deleteMany({ where: { created_by_user_id: tenantId } });

          await tx.patient_consent_authorization_sessions.deleteMany({ where: { doctor_id: dp.id } });
          await tx.patient_consent_grants.deleteMany({ where: { doctor_id: dp.id } });

          await tx.prescription_favorites.deleteMany({ where: { doctor_id: dp.id } });
          await tx.prescriptions.deleteMany({ where: { doctor_id: dp.id } });
          await tx.appointment_reviews.deleteMany({ where: { doctor_id: dp.id } });

          await tx.subscription_payments.deleteMany({ where: { doctor_id: dp.id } });
          await tx.subscriptions.deleteMany({ where: { doctor_id: dp.id } });
          await tx.consultation_billings.deleteMany({ where: { doctor_id: dp.id } });
          await tx.queue_tokens.deleteMany({ where: { doctor_id: dp.id } });
          await tx.appointments.deleteMany({ where: { doctor_id: dp.id } });

          const doctorChambers = await tx.chambers.findMany({ where: { doctor_id: dp.id }, select: { id: true } });
          const chamberIds = doctorChambers.map(c => c.id);
          if (chamberIds.length > 0) {
            await tx.appointment_counters.deleteMany({ where: { chamber_id: { in: chamberIds } } });
            await tx.token_counters.deleteMany({ where: { chamber_id: { in: chamberIds } } });
            await tx.assistant_permissions.deleteMany({ where: { chamber_id: { in: chamberIds } } });
          }
          await tx.assistant_permissions.deleteMany({ where: { doctor_id: dp.id } });

          await tx.doctor_schedules.deleteMany({ where: { doctor_id: dp.id } });
          await tx.doctor_leaves.deleteMany({ where: { doctor_id: dp.id } });
          await tx.chambers.deleteMany({ where: { doctor_id: dp.id } });
          await tx.support_tickets.deleteMany({ where: { user_id: tenantId } });
          await tx.sms_logs.deleteMany({ where: { doctor_id: dp.id } });
          await tx.prescription_settings.deleteMany({ where: { doctor_id: tenantId } });
          await tx.doctor_profiles.delete({ where: { user_id: tenantId } });
        }
        await tx.users.delete({ where: { id: tenantId } });
        // Audit log skipped for hard delete
        return NextResponse.json({ success: true });
      }
    });

    // Audit log for non-delete actions
    await prisma.audit_logs.create({
      data: {
        user_id: payload.userId,
        action: `doctor_${action}`,
        entity: 'doctor',
        entity_id: tenantId,
        payload: { target: tenantId },
        ip_address: getClientIp(request)
      }
    });

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('Action API error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
