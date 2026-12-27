import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { executeWithRetry } from '@/lib/retry';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

// Dhaka timezone offset in hours (UTC+6)
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

function getDhakaDateBoundaries(slotDate: Date): { todayStart: Date; todayEnd: Date } {
  const dhakaMs = slotDate.getTime() + DHAKA_OFFSET_MS;
  const dhaka = new Date(dhakaMs);

  const dhakaYear = dhaka.getUTCFullYear();
  const dhakaMonth = dhaka.getUTCMonth();
  const dhakaDay = dhaka.getUTCDate();

  const todayStart = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 0, 0, 0) - DHAKA_OFFSET_MS);
  const todayEnd = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 23, 59, 59, 999) - DHAKA_OFFSET_MS);

  return { todayStart, todayEnd };
}

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Check
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'portal_book', 10, 60);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many booking requests. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { doctorSlug, chamberId, slotTime, family_member_id, visitType } = body;

    if (!doctorSlug || !chamberId || !slotTime) {
      return NextResponse.json({ error: 'Missing booking details' }, { status: 400 });
    }

    const dateStr = typeof slotTime === 'string' ? slotTime.split('T')[0] : new Date(slotTime).toISOString().split('T')[0];
    const [y, m, d] = dateStr.split('-').map(Number);
    if (isNaN(y) || isNaN(m) || isNaN(d)) {
      return NextResponse.json({ error: 'Invalid slot time format' }, { status: 400 });
    }
    const slotDate = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));

    // 2. Authenticate Patient
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Please log in to book appointments' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized: Patient account required' }, { status: 401 });
    }

    // Resolve patient_profile record
    let patientProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
    });

    if (!patientProfile) {
      const user = await prisma.users.findUnique({ where: { id: payload.userId } });
      if (!user) {
        return NextResponse.json({ error: 'Patient user account not found' }, { status: 404 });
      }
      const validGenders = ['male', 'female', 'other'];
      const chosenGender = body.gender && validGenders.includes(String(body.gender).toLowerCase())
        ? (String(body.gender).toLowerCase() as 'male' | 'female' | 'other')
        : 'other';

      patientProfile = await prisma.patient_profiles.create({
        data: {
          user_id: user.id,
          full_name: user.full_name,
          mobile: user.mobile,
          gender: chosenGender,
          created_by_user_id: user.id,
        },
      });
    }

    let patientProfileId = patientProfile.id;

    if (family_member_id) {
      const dependent = await prisma.patient_dependents.findFirst({
        where: {
          id: family_member_id,
          primary_user_id: payload.userId,
        },
      });

      if (!dependent) {
        return NextResponse.json({ error: 'Family member not found or unauthorized' }, { status: 404 });
      }

      patientProfileId = dependent.dependent_patient_profile_id;
    }
    // 3. Resolve Doctor and Tenant
    const doctor = await prisma.doctor_profiles.findFirst({
      where: {
        OR: [
          { user_id: doctorSlug },
          { id: doctorSlug },
        ],
      },
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    const doctorId = doctor.id;

    // 5. Retrieve Chamber details for fees
    const chamber = await prisma.chambers.findUnique({
      where: { 
        id: chamberId,
      },
    });

    if (!chamber) {
      return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    }

    // 5a. Check doctor leave
    const doctorLeaveConflict = await prisma.doctor_leaves.findFirst({
      where: {
        doctor_id: doctorId,
        start_date: { lte: slotDate },
        end_date: { gte: slotDate },
      },
    });

    if (doctorLeaveConflict) {
      return NextResponse.json(
        { error: 'Doctor is on leave on this date. Please choose another day.' },
        { status: 409 }
      );
    }

    // 5a-2. Check if doctor has a schedule on this day of week for this chamber
    const dayOfWeek = slotDate.getUTCDay();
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

    // 5b. Determine appointment type (auto-detect if not provided by patient)
    if (!visitType) {
      const previousAppt = await prisma.appointments.findFirst({
        where: {
          doctor_id: doctorId,
          patient_id: patientProfileId,
          status: { in: ['completed'] },
        },
      });
      // If patient has previously visited, default to follow_up, otherwise first_visit
    }

    // 6. Calculate queue token & perform booking transaction
    let assignedTokenNumber = 1;
    let bookingResult;

    try {
      bookingResult = await executeWithRetry(async () => {
        return await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "chambers" WHERE id = ${chamberId} FOR UPDATE`;

          // Check schedule capacity limit
          if (doctorSchedule.max_patients && doctorSchedule.max_patients > 0) {
            const activeAppointmentsCount = await tx.appointments.count({
              where: {
                doctor_id: doctorId,
                chamber_id: chamberId,
                appointment_date: slotDate,
                status: { in: ['scheduled', 'completed'] },
              },
            });

            if (activeAppointmentsCount >= doctorSchedule.max_patients) {
              throw new Error('SCHEDULE_CAPACITY_REACHED');
            }
          }

          // Check if patient already booked a serial for this doctor on this day
          const existingPatientAppt = await tx.appointments.findFirst({
            where: {
              doctor_id: doctorId,
              patient_id: patientProfileId,
              appointment_date: slotDate,
              status: { in: ['scheduled', 'completed'] },
            },
          });

          if (existingPatientAppt) {
            throw new Error('ALREADY_BOOKED');
          }

          // Ensure sequential tokens resiliently by checking actual max across appointments, queue_tokens, and token_counters
          const [maxAppt, maxQueueToken, tokenCounter] = await Promise.all([
            tx.appointments.findFirst({
              where: { chamber_id: chamberId, appointment_date: slotDate, serial_number: { lt: 999000 } },
              orderBy: { serial_number: 'desc' },
              select: { serial_number: true },
            }),
            tx.queue_tokens.findFirst({
              where: { chamber_id: chamberId, date: slotDate, token_number: { lt: 999000 } },
              orderBy: { token_number: 'desc' },
              select: { token_number: true },
            }),
            tx.token_counters.findUnique({
              where: { chamber_id_date: { chamber_id: chamberId, date: slotDate } },
              select: { last_token_number: true },
            }),
          ]);

          const currentHighest = Math.max(
            maxAppt?.serial_number ?? 0,
            maxQueueToken?.token_number ?? 0,
            tokenCounter?.last_token_number ?? 0
          );
          const nextSerial = currentHighest + 1;

          await tx.token_counters.upsert({
            where: {
              chamber_id_date: { chamber_id: chamberId, date: slotDate }
            },
            update: { last_token_number: nextSerial },
            create: { chamber_id: chamberId, date: slotDate, last_token_number: nextSerial }
          });
          
          assignedTokenNumber = nextSerial;

          // Create Appointment
          const app = await tx.appointments.create({
            data: {
              patient_id: patientProfileId,
              chamber_id: chamberId,
              doctor_id: doctorId,
              appointment_date: slotDate,
              status: 'scheduled',
              serial_number: assignedTokenNumber,
              visit_type: visitType === 'follow_up' ? 'follow_up' : 'first_visit',
              booked_by_role: 'patient',
            },
          });

          // Create Queue Token
          await tx.queue_tokens.create({
            data: {
              doctor_id: doctorId,
              chamber_id: chamberId,
              appointment_id: app.id,
              patient_id: patientProfileId,
              date: slotDate,
              token_number: assignedTokenNumber,
              queue_sequence: assignedTokenNumber,
              status: 'waiting',
            },
          });

          // Create pending Consultation Billing record for reception / assistant collection
          const fee = visitType === 'follow_up'
            ? Number(chamber.followup_fee)
            : Number(chamber.consultation_fee);

          await tx.consultation_billings.create({
            data: {
              doctor_id: doctorId,
              chamber_id: chamberId,
              appointment_id: app.id,
              patient_id: patientProfileId,
              consultation_fee: fee,
              discount: 0,
              net_amount: fee,
              payment_method: 'cash',
              payment_status: 'pending',
              collected_by_user_id: doctor.user_id,
            },
          });

          return app;
        }, {
          timeout: 20000,
        });
      }, 5, 100);
    } catch (txError) {
      if (txError instanceof Error && txError.message === 'ALREADY_BOOKED') {
        return NextResponse.json({ error: 'ALREADY_BOOKED' }, { status: 409 });
      }
      if (txError instanceof Error && txError.message === 'SCHEDULE_CAPACITY_REACHED') {
        return NextResponse.json(
          { error: `Booking limit reached for this session (${doctorSchedule.max_patients} patients max). Please select another date or chamber.` },
          { status: 400 }
        );
      }

      throw txError;
    }

    // ── Post-Booking Async Tasks (Notifications & SMS) ──
    // Fire-and-forget: do not await
    (async () => {
      try {
        const doctorUser = await prisma.users.findUnique({ where: { id: doctor.user_id }, select: { full_name: true } });
        // Notification logic can be added here
      } catch (notifErr) {
        console.error('[BOOKING] Failed to send notification/SMS:', notifErr);
      }
    })();

    return NextResponse.json({
      success: true,
      message: 'Appointment booked successfully.',
      appointmentId: bookingResult.id,
      tokenNumber: assignedTokenNumber,
    });
  } catch (error) {
    console.error('Portal slot booking error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
