export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { executeWithRetry } from '@/lib/retry';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { getDhakaDateBoundaries } from '@/lib/date-utils';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const status = searchParams.get('status');
    const dateFrom = searchParams.get('from');
    const dateTo = searchParams.get('to');
    const doctorId = searchParams.get('doctorId');
    const skip = (page - 1) * limit;

    // RLS handles the isolation! We just need to build the search filter.
    const where: any = {};

    if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true }
      });
      where.doctor_id = docProfile?.id || payload.doctorId;
    } else if (payload.role === 'assistant') {
      const assistantRows = await prisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId, can_manage_appointments: true },
        select: { doctor_id: true, chamber_id: true },
      });
      if (assistantRows.length === 0) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view appointments' }, { status: 403 });
      }
      const allowedChamberIds = assistantRows.map(r => r.chamber_id);
      where.doctor_id = doctorId || assistantRows[0].doctor_id;
      where.chamber_id = { in: allowedChamberIds };
    }

    if (status && status !== 'all') {
      if (status === 'active') {
        where.status = { not: 'cancelled' };
      } else {
        where.status = status;
      }
    }

    if (dateFrom || dateTo) {
      // @db.Date columns: use exact equality or a range of exact Date values.
      // Both dateFrom and dateTo map to midnight UTC of their respective days.
      const slotFilter: any = {};
      if (dateFrom) {
        const [y, m, d] = dateFrom.split('-').map(Number);
        slotFilter.gte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
      }
      if (dateTo) {
        const [y, m, d] = dateTo.split('-').map(Number);
        slotFilter.lte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
      }
      where.appointment_date = slotFilter;
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const [appointments, total] = await Promise.all([
      rlsPrisma.appointments.findMany({
        where,
        include: {
          patient_profiles: {
            select: { full_name: true },
          },
          chambers: {
            select: { id: true, name: true, consultation_fee: true, followup_fee: true },
          },
          queue_tokens: {
            select: { token_number: true, status: true },
          },
          consultation_billings: {
            select: { id: true, net_amount: true, payment_status: true, consultation_fee: true, discount: true },
          },
          prescriptions: {
            select: { id: true },
          },
        },
        orderBy: [
          { appointment_date: 'desc' },
          { serial_number: 'asc' }
        ],
        skip,
        take: limit,
      }),
      rlsPrisma.appointments.count({ where }),
    ]);

    const effectiveDoctorId = where.doctor_id || null;
    let doctorSchedules: any[] = [];
    if (effectiveDoctorId) {
      doctorSchedules = await rlsPrisma.doctor_schedules.findMany({
        where: { doctor_id: effectiveDoctorId, deleted_at: null }
      });
    }

    return NextResponse.json({
      appointments: appointments.map((app) => {
        let finalSlotTime = app.appointment_date.toISOString();
        if (doctorSchedules.length > 0) {
          const dayOfWeek = app.appointment_date.getUTCDay();
          const schedule = doctorSchedules.find(s => s.chamber_id === app.chamber_id && s.day_of_week === dayOfWeek);
          if (schedule) {
            const h = schedule.start_time.getUTCHours().toString().padStart(2, '0');
            const m = schedule.start_time.getUTCMinutes().toString().padStart(2, '0');
            const datePart = app.appointment_date.toISOString().split('T')[0];
            finalSlotTime = `${datePart}T${h}:${m}:00`;
          }
        }

        const expectedFee = app.visit_type === 'follow_up'
          ? Number(app.chambers?.followup_fee ?? 0)
          : Number(app.chambers?.consultation_fee ?? 0);

        const billingTotal = app.consultation_billings
          ? Number(app.consultation_billings.net_amount)
          : expectedFee;

        const billingStatus = app.consultation_billings?.payment_status
          ? app.consultation_billings.payment_status.toLowerCase()
          : 'pending';

        return {
          id: app.id,
          patientId: app.patient_id,
          patientNameEn: app.patient_profiles?.full_name || null,
          patientNameBn: app.patient_profiles?.full_name || null,
          chamberName: app.chambers?.name,
          chamberId: app.chamber_id,
          slotTime: finalSlotTime,
          status: app.status,
          tokenNumber: app.queue_tokens?.token_number ?? app.serial_number ?? null,
          tokenStatus: app.queue_tokens?.status ?? null,
          billingId: app.consultation_billings?.id ?? null,
          billingTotal,
          billingStatus,
          appointmentType: app.visit_type,
          hasPrescription: !!app.prescriptions,
        };
      }),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Appointments list API error:', error);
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

    // Validate role
    if (payload.role !== 'doctor' && payload.role !== 'assistant') {
      return NextResponse.json({ error: 'Forbidden: Access denied' }, { status: 403 });
    }

    // 1. Rate Limiting Check
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'dashboard_appointments_create', 10, 60);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many booking requests. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { patientName, patientPhone, chamberId, slotTime } = body;
    const appointmentType = body.appointmentType || 'first_visit';

    if (!patientName?.trim() || !patientPhone?.trim() || !chamberId || !slotTime) {
      return NextResponse.json({ error: 'patientName, patientPhone, chamberId and slotTime are required' }, { status: 400 });
    }

    const { normalizePhone } = await import('@/lib/phone');
    const normalizedPhone = normalizePhone(patientPhone) ?? patientPhone;

    // Resolve doctor_id
    let doctorId = payload.userId;
    if (payload.role === 'assistant') {
      const perm = await prisma.assistant_permissions.findFirst({
        where: {
          assistant_user_id: payload.userId,
          chamber_id: chamberId,
          OR: [
            { can_manage_appointments: true },
            { can_manage_queue: true },
          ],
        },
        select: { doctor_id: true },
      });
      if (!perm) {
        return NextResponse.json({ error: 'Forbidden: You do not have appointment responsibility for this chamber' }, { status: 403 });
      }
      doctorId = perm.doctor_id;
    } else if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true }
      });
      doctorId = docProfile?.id || '';
    }

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    const rlsPrisma = getPrismaWithRls(payload);

    // Verify chamber access (RLS makes this safe)
    const chamber = await rlsPrisma.chambers.findFirst({
      where: {
        id: chamberId,
        doctor_id: doctorId,
        deleted_at: null,
      },
    });

    if (!chamber) {
      return NextResponse.json({ error: 'Chamber not found or access denied' }, { status: 404 });
    }

    const dateStr = typeof slotTime === 'string' ? slotTime.split('T')[0] : new Date(slotTime).toISOString().split('T')[0];
    const [y, m, d] = dateStr.split('-').map(Number);
    if (isNaN(y) || isNaN(m) || isNaN(d)) {
      return NextResponse.json({ error: 'Invalid slotTime date' }, { status: 400 });
    }
    // @db.Date — dayStart is used as the exact date value for all @db.Date column filters
    const dayStart = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));

    // Check doctor leave on this date
    const doctorLeave = await prisma.doctor_leaves.findFirst({
      where: {
        doctor_id: doctorId,
        start_date: { lte: dayStart },
        end_date: { gte: dayStart },
      },
    });

    if (doctorLeave) {
      return NextResponse.json(
        { error: 'Doctor is on leave on this date. Cannot create appointment.' },
        { status: 409 }
      );
    }

    // Check doctor schedule on this day of week
    const dayOfWeek = dayStart.getUTCDay();
    const doctorSchedule = await prisma.doctor_schedules.findFirst({
      where: {
        doctor_id: doctorId,
        chamber_id: chamberId,
        day_of_week: dayOfWeek,
        deleted_at: null,
      },
    });

    if (!doctorSchedule) {
      return NextResponse.json(
        { error: 'Doctor has no schedule at this chamber on the selected day of the week.' },
        { status: 400 }
      );
    }

    // Determine target patient profile ID
    let patientProfileId: string;
    const existingUser = await prisma.users.findFirst({
      where: {
        mobile: normalizedPhone,
      },
      select: { id: true },
    });

    const trimmedPatientName = patientName.trim();

    if (existingUser) {
      let profile = await prisma.patient_profiles.findFirst({
        where: { user_id: existingUser.id },
      });
      if (!profile) {
        profile = await prisma.patient_profiles.create({
          data: {
            user_id: existingUser.id,
            full_name: trimmedPatientName,
            mobile: normalizedPhone,
            gender: 'other', // fallback
            created_by_user_id: payload.userId,
            created_at_chamber_id: chamberId,
          },
        });
      }
      patientProfileId = profile.id;
    } else {
      // Create new placeholder (stub) patient user
      const { randomBytes } = await import('crypto');
      const generatedEmail = `patient-${Date.now()}-${Math.floor(Math.random() * 1000)}@chamberly.com`;
      const stubUser = await prisma.users.create({
        data: {
          mobile: normalizedPhone,
          email: generatedEmail,
          password_hash: `LOCKED:${randomBytes(32).toString('hex')}`,
          role: 'patient',
          full_name: trimmedPatientName,
        },
      });

      const profile = await prisma.patient_profiles.create({
        data: {
          user_id: stubUser.id,
          full_name: trimmedPatientName,
          mobile: normalizedPhone,
          gender: 'other',
          created_by_user_id: payload.userId,
          created_at_chamber_id: chamberId,
        },
      });
      patientProfileId = profile.id;
    }

    // Run transaction inside a retry loop to prevent double booking and lock table
    let tokenNumber = 1;
    let result;

    try {
      result = await executeWithRetry(async () => {
        return await rlsPrisma.$transaction(async (tx) => {
          // Row-Level Database Lock
          await tx.$executeRaw`SELECT id FROM chambers WHERE id = ${chamberId}::uuid FOR UPDATE`;

          // Check schedule capacity limit
          if (doctorSchedule.max_patients && doctorSchedule.max_patients > 0) {
            const activeAppointmentsCount = await tx.appointments.count({
              where: {
                doctor_id: doctorId,
                chamber_id: chamberId,
                appointment_date: dayStart,
                status: { in: ['scheduled', 'completed'] },
              },
            });

            if (activeAppointmentsCount >= doctorSchedule.max_patients) {
              throw new Error('SCHEDULE_CAPACITY_REACHED');
            }
          }

          const duplicate = await tx.appointments.findFirst({
            where: {
              chamber_id: chamberId,
              // @db.Date — exact equality
              appointment_date: dayStart,
              patient_id: patientProfileId,
              status: 'scheduled',
            },
          });

          if (duplicate) {
            throw new Error('This patient already has an appointment today');
          }

          // Ensure sequential tokens resiliently by checking actual max across appointments, queue_tokens, and token_counters
          const [maxAppt, maxQueueToken, tokenCounter] = await Promise.all([
            tx.appointments.findFirst({
              where: { chamber_id: chamberId, appointment_date: dayStart, serial_number: { lt: 999000 } },
              orderBy: { serial_number: 'desc' },
              select: { serial_number: true },
            }),
            tx.queue_tokens.findFirst({
              where: { chamber_id: chamberId, date: dayStart, token_number: { lt: 999000 } },
              orderBy: { token_number: 'desc' },
              select: { token_number: true },
            }),
            tx.token_counters.findUnique({
              where: { chamber_id_date: { chamber_id: chamberId, date: dayStart } },
              select: { last_token_number: true },
            }),
          ]);

          const currentHighest = Math.max(
            maxAppt?.serial_number ?? 0,
            maxQueueToken?.token_number ?? 0,
            tokenCounter?.last_token_number ?? 0
          );
          const nextSerial = currentHighest + 1;

          // Use the token_counters table in the new schema
          await tx.token_counters.upsert({
            where: {
              chamber_id_date: { chamber_id: chamberId, date: dayStart }
            },
            update: { last_token_number: nextSerial },
            create: { chamber_id: chamberId, date: dayStart, last_token_number: nextSerial }
          });
          
          tokenNumber = nextSerial;

          // Create Appointment with valid patient_profiles.id
          const appt = await tx.appointments.create({
            data: {
              doctor_id: doctorId,
              patient_id: patientProfileId,
              chamber_id: chamberId,
              appointment_date: dayStart,
              status: 'scheduled',
              serial_number: tokenNumber,
              visit_type: appointmentType === 'follow_up' ? 'follow_up' : 'first_visit',
              booked_by_role: payload.role as any,
            },
          });

          // Create QueueToken with valid patient_profiles.id
          await tx.queue_tokens.create({
            data: {
              doctor_id: doctorId,
              chamber_id: chamberId,
              appointment_id: appt.id,
              patient_id: patientProfileId,
              date: dayStart,
              token_number: tokenNumber,
              queue_sequence: tokenNumber, // Simple sequence mapped to token initially
              status: 'waiting',
            },
          });

          // Create Billing with valid patient_profiles.id
          const fee = appointmentType === 'first_visit' ? chamber.consultation_fee : chamber.followup_fee;
          await tx.consultation_billings.create({
            data: {
              doctor_id: doctorId,
              chamber_id: chamberId,
              appointment_id: appt.id,
              patient_id: patientProfileId,
              consultation_fee: fee,
              discount: 0,
              net_amount: fee,
              payment_status: 'paid', // Or pending based on flow, but the new schema requires collected_by_user_id
              collected_by_user_id: payload.userId,
            },
          });

          return appt;
        }, {
          timeout: 20000,
        });
      }, 5, 100);
    } catch (txError) {
      if (txError instanceof Error && txError.message === 'This patient already has an appointment today') {
        return NextResponse.json({ error: txError.message }, { status: 409 });
      }
      if (txError instanceof Error && txError.message === 'SCHEDULE_CAPACITY_REACHED') {
        return NextResponse.json(
          { error: `Capacity limit reached (${doctorSchedule.max_patients} patients max for this schedule). Cannot book more patients.` },
          { status: 400 }
        );
      }
      throw txError;
    }

    // Fire-and-forget activity log
    prisma.audit_logs.create({
      data: {
        user_id: payload.userId,
        action: 'manual_appointment_created',
        entity: 'appointments',
        entity_id: result.id,
      },
    }).catch(() => { /* silent */ });

    return NextResponse.json({
      message: 'Appointment booked successfully',
      appointmentId: result.id,
      tokenNumber,
    });
  } catch (error) {
    console.error('Manual booking POST error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}

