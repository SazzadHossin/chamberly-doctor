import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { executeWithRetry } from '@/lib/retry';

// ─── PATCH: Cancel or Reschedule an appointment ───────────────────────────
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { action, newSlotTime } = body;

    if (!['cancel', 'reschedule'].includes(action)) {
      return NextResponse.json({ error: 'action must be "cancel" or "reschedule"' }, { status: 400 });
    }

    // Retrieve the patient profile by user_id
    const myProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
      select: { id: true },
    });
    
    if (!myProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
      select: { dependent_patient_profile_id: true }
    });

    const allPatientProfileIds = [
      myProfile.id,
      ...dependents.map((d) => d.dependent_patient_profile_id),
    ];

    // Retrieve appointment
    const appointment = await prisma.appointments.findFirst({
      where: {
        id,
        patient_id: { in: allPatientProfileIds },
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    if (action === 'cancel') {
      // Execute cancellation atomically without collision-prone sequential serial shifting
      await prisma.$transaction(async (tx) => {
        // 1. Update appointment status and cancellation metadata
        await tx.appointments.update({
          where: { id },
          data: { 
            status: 'cancelled',
            cancelled_at: new Date(),
            cancellation_reason: 'Cancelled by patient via portal',
            cancelled_by_role: 'patient',
            cancelled_by_user_id: payload.userId
          },
        });

        // 2. Mark queue tokens as cancelled
        await tx.queue_tokens.updateMany({
          where: { appointment_id: id },
          data: { 
            status: 'cancelled',
          },
        });
      });

      return NextResponse.json({ message: 'Appointment cancelled successfully.' });
    }

    // ── RESCHEDULE ────────────────────────────────────────────────────────
    if (action === 'reschedule') {
      if (!newSlotTime) {
        return NextResponse.json({ error: 'newSlotTime is required for reschedule' }, { status: 400 });
      }

      const newSlotDate = new Date(newSlotTime);
      if (isNaN(newSlotDate.getTime())) {
        return NextResponse.json({ error: 'Invalid newSlotTime format' }, { status: 400 });
      }

      // Verify doctor leave on new date
      const doctorLeaveConflict = await prisma.doctor_leaves.findFirst({
        where: {
          doctor_id: appointment.doctor_id,
          start_date: { lte: newSlotDate },
          end_date: { gte: newSlotDate },
        },
      });
      if (doctorLeaveConflict) {
        return NextResponse.json(
          { error: 'Doctor is on leave on the selected date. Please choose another day.' },
          { status: 409 }
        );
      }

      // Verify active schedule on new date
      const dayOfWeek = newSlotDate.getUTCDay();
      const doctorSchedule = await prisma.doctor_schedules.findFirst({
        where: {
          doctor_id: appointment.doctor_id,
          chamber_id: appointment.chamber_id,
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

      let assignedTokenNumber = 0;

      await executeWithRetry(async () => {
        await prisma.$transaction(async (tx) => {
          // Verify no active appointment exists on this new date
          const existing = await tx.appointments.findFirst({
            where: {
              doctor_id: appointment.doctor_id,
              patient_id: appointment.patient_id,
              appointment_date: newSlotDate,
              status: { in: ['scheduled', 'completed'] },
              id: { not: id },
            },
          });

          if (existing) {
            throw new Error('ALREADY_BOOKED');
          }

          // Generate new serial for the new date resiliently across appointments, queue_tokens, and token_counters
          const [maxAppt, maxQueueToken, tokenCounter] = await Promise.all([
            tx.appointments.findFirst({
              where: { chamber_id: appointment.chamber_id, appointment_date: newSlotDate, serial_number: { lt: 999000 } },
              orderBy: { serial_number: 'desc' },
              select: { serial_number: true },
            }),
            tx.queue_tokens.findFirst({
              where: { chamber_id: appointment.chamber_id, date: newSlotDate, token_number: { lt: 999000 } },
              orderBy: { token_number: 'desc' },
              select: { token_number: true },
            }),
            tx.token_counters.findUnique({
              where: { chamber_id_date: { chamber_id: appointment.chamber_id, date: newSlotDate } },
              select: { last_token_number: true },
            }),
          ]);

          const currentHighest = Math.max(
            maxAppt?.serial_number ?? 0,
            maxQueueToken?.token_number ?? 0,
            tokenCounter?.last_token_number ?? 0
          );
          assignedTokenNumber = currentHighest + 1;

          await tx.token_counters.upsert({
            where: {
              chamber_id_date: {
                chamber_id: appointment.chamber_id,
                date: newSlotDate
              }
            },
            update: { last_token_number: assignedTokenNumber },
            create: { chamber_id: appointment.chamber_id, date: newSlotDate, last_token_number: assignedTokenNumber }
          });

          const oldDate = appointment.appointment_date;
          const originalSerial = appointment.serial_number || 0;

          // Update the appointment (moves it out of the old date's unique constraint space)
          await tx.appointments.update({
            where: { id },
            data: { 
              appointment_date: newSlotDate,
              serial_number: assignedTokenNumber,
            },
          });

          // Slide old date's serial numbers down sequentially to close the gap
          if (oldDate.getTime() !== newSlotDate.getTime() && originalSerial > 0) {
            const subsequentAppointments = await tx.appointments.findMany({
              where: {
                chamber_id: appointment.chamber_id,
                appointment_date: oldDate,
                serial_number: { gt: originalSerial, lt: 999000 },
                status: { not: 'cancelled' }
              },
              orderBy: { serial_number: 'asc' }
            });
            for (const app of subsequentAppointments) {
              await tx.appointments.update({
                where: { id: app.id },
                data: { serial_number: app.serial_number! - 1 }
              });
            }
          }

          // Update or Create the Queue Token
          const existingToken = await tx.queue_tokens.findFirst({
            where: { appointment_id: id }
          });

          if (existingToken) {
            const oldTokenNumber = existingToken.token_number;
            await tx.queue_tokens.update({
              where: { id: existingToken.id },
              data: {
                date: newSlotDate,
                token_number: assignedTokenNumber,
                queue_sequence: assignedTokenNumber,
                status: 'waiting'
              }
            });

            if (oldDate.getTime() !== newSlotDate.getTime()) {
              const subsequentTokens = await tx.queue_tokens.findMany({
                where: {
                  chamber_id: appointment.chamber_id,
                  date: oldDate,
                  token_number: { gt: oldTokenNumber, lt: 999000 },
                  status: { not: 'cancelled' }
                },
                orderBy: { token_number: 'asc' }
              });
              for (const token of subsequentTokens) {
                await tx.queue_tokens.update({
                  where: { id: token.id },
                  data: { token_number: token.token_number - 1, queue_sequence: token.queue_sequence - 1 }
                });
              }

              // Decrement old date's token counter
              await tx.token_counters.updateMany({
                where: {
                  chamber_id: appointment.chamber_id,
                  date: oldDate,
                  last_token_number: { gt: 0 }
                },
                data: { last_token_number: { decrement: 1 } }
              });
            }
          } else {
            await tx.queue_tokens.create({
              data: {
                doctor_id: appointment.doctor_id,
                chamber_id: appointment.chamber_id,
                appointment_id: id,
                patient_id: appointment.patient_id,
                date: newSlotDate,
                token_number: assignedTokenNumber,
                queue_sequence: assignedTokenNumber,
                status: 'waiting',
              }
            });
          }
        }, { timeout: 20000 });
      }, 5, 100);

      return NextResponse.json({
        message: 'Appointment rescheduled successfully.',
        newSlotTime: newSlotDate.toISOString(),
        newTokenNumber: assignedTokenNumber,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof Error && error.message === 'ALREADY_BOOKED') {
      return NextResponse.json({ error: 'You already have an appointment on this date.' }, { status: 409 });
    }
    console.error('Appointment action error:', error);
    // Return the actual error message so the client can show it, helping us debug!
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error?.message || String(error)
    }, { status: 500 });
  }
}
