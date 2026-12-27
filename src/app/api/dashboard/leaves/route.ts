import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { prisma } from '@/lib/prisma';
import { sendSms } from '@/lib/sms';
import { getDhakaRangeFromStrings, toDhakaDateString } from '@/lib/date-utils';

// ─── GET: List all leaves for this doctor ─────────────────────────────────
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);
    
    let effectiveDoctorProfileId: string | null = null;
    let doctorProfile: any = null;

    if (payload.role === 'doctor') {
      doctorProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
      });
      effectiveDoctorProfileId = doctorProfile?.id || null;
    } else if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
      });
      if (assistant) {
        effectiveDoctorProfileId = assistant.doctor_id;
        doctorProfile = await prisma.doctor_profiles.findUnique({
          where: { id: assistant.doctor_id },
        });
      }
    }

    if (!doctorProfile || !effectiveDoctorProfileId) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorProfileId);
    if (subGuard) return subGuard;

    const { searchParams } = new URL(request.url);
    const chamberId = searchParams.get('chamberId'); // kept for UI compat, leaves are global per doctor

    // In the new schema, leaves are global per doctor (doctor_leaves).
    const leaves = await prisma.doctor_leaves.findMany({
      where: { doctor_id: doctorProfile.id },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({
      leaves: leaves.map((l) => ({
        id: l.id,
        chamberId: 'all',
        chamberName: 'All Chambers (Global)',
        type: 'specific', // new schema only supports date ranges
        dayOrDate: toDhakaDateString(l.start_date),
        startDate: toDhakaDateString(l.start_date),
        endDate: toDhakaDateString(l.end_date),
      })),
    });
  } catch (error) {
    console.error('Leaves GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── POST: Add a new leave ────────────────────────────────────────────────
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const doctorProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      include: { users_doctor_profiles_user_idTousers: true },
    });
    
    if (!doctorProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const subGuard = await requireActiveSubscription(doctorProfile.id);
    if (subGuard) return subGuard;

    const body = await request.json();
    const { type, dayOrDate, startDate, endDate, policy, reason } = body;
    const fromDate = startDate || dayOrDate;
    const toDate = endDate || dayOrDate;

    if (!fromDate) {
      return NextResponse.json({ error: 'dayOrDate (or startDate) is required' }, { status: 400 });
    }

    if (type === 'recurring') {
      return NextResponse.json({ error: 'Recurring leaves are no longer supported in the new system.' }, { status: 400 });
    }

    const { timestamptzFilter, dbDateFilter } = getDhakaRangeFromStrings(fromDate, toDate);

    // Prevent duplicate overlapping leaves for this doctor
    const existingLeave = await prisma.doctor_leaves.findFirst({
      where: {
        doctor_id: doctorProfile.id,
        start_date: { lte: timestamptzFilter?.lte },
        end_date: { gte: timestamptzFilter?.gte },
      },
    });
    if (existingLeave) {
      return NextResponse.json(
        { error: 'A leave already exists covering this date range.' },
        { status: 409 }
      );
    }

    // 1. Check for conflicting appointments
    const conflictingAppointments = await prisma.appointments.findMany({
      where: {
        doctor_id: doctorProfile.id,
        status: 'scheduled',
        appointment_date: dbDateFilter,
      },
      include: {
        patient_profiles: true,
      },
    });

    if (conflictingAppointments.length > 0 && policy !== 'force_cancel') {
      return NextResponse.json(
        {
          error: 'LEAVE_CONFLICT',
          message: `There are ${conflictingAppointments.length} appointments on this date.`,
          conflicts: conflictingAppointments.map((a) => ({
            id: a.id,
            patientName: a.patient_profiles?.full_name || 'Unknown Patient',
            slotTime: a.appointment_date,
            tokenNumber: a.serial_number,
          })),
        },
        { status: 409 }
      );
    }

    let cancelledCount = 0;

    // 2. Transaction: Create leave and cancel appointments + queue tokens
    const createdLeave = await prisma.$transaction(async (tx) => {
      const leave = await tx.doctor_leaves.create({
        data: {
          doctor_id: doctorProfile.id,
          start_date: timestamptzFilter?.gte || new Date(),
          end_date: timestamptzFilter?.lte || new Date(),
          reason: reason?.trim() || 'Doctor emergency leave',
        },
      });

      if (conflictingAppointments.length > 0) {
        const appointmentIds = conflictingAppointments.map((a) => a.id);

        const result = await tx.appointments.updateMany({
          where: {
            id: { in: appointmentIds },
          },
          data: {
            status: 'cancelled',
            cancellation_reason: reason?.trim() || 'Doctor emergency leave',
            updated_at: new Date(),
          },
        });
        cancelledCount = result.count;

        // Atomically cancel all associated queue tokens as well
        await tx.queue_tokens.updateMany({
          where: {
            OR: [
              { appointment_id: { in: appointmentIds } },
              {
                doctor_id: doctorProfile.id,
                date: dbDateFilter,
                status: { in: ['waiting', 'in_chamber'] },
              },
            ],
          },
          data: {
            status: 'cancelled',
            updated_at: new Date(),
          },
        });
      }
      return leave;
    });

    // 3. Send SMS notifications
    if (conflictingAppointments.length > 0) {
      Promise.all(conflictingAppointments.map(async (app) => {
        const phone = app.patient_profiles?.mobile;
        const patientName = app.patient_profiles?.full_name || 'Patient';
        if (phone) {
          const dateStr = new Date(app.appointment_date).toLocaleDateString('en-BD');
          const message = `Dear ${patientName}, your appointment with Dr. ${doctorProfile.users_doctor_profiles_user_idTousers?.full_name || 'Doctor'} on ${dateStr} has been cancelled due to an emergency. Please rebook. - Chamberly`;
          try {
            await sendSms(phone, message, 'SYSTEM_ALERT');
          } catch (err) {
            console.error('Failed to send cancellation SMS to', phone, err);
          }
        }
      })).catch(console.error);
    }

    return NextResponse.json(
      {
        message: 'Leave added successfully',
        leaveId: createdLeave.id,
        cancelledCount,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Leave POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── DELETE: Remove a leave by id ────────────────────────────────────────
export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const doctorProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
    });

    if (!doctorProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const subGuard = await requireActiveSubscription(doctorProfile.id);
    if (subGuard) return subGuard;

    const { searchParams } = new URL(request.url);
    const leaveId = searchParams.get('id');

    if (!leaveId) {
      return NextResponse.json({ error: 'Leave id is required as query param ?id=' }, { status: 400 });
    }

    const rlsPrisma = getPrismaWithRls({ ...payload, doctorId: doctorProfile.id });

    const leave = await prisma.doctor_leaves.findFirst({
      where: { id: leaveId, doctor_id: doctorProfile.id },
    });

    if (!leave) {
      return NextResponse.json({ error: 'Leave not found' }, { status: 404 });
    }

    await prisma.doctor_leaves.delete({ where: { id: leaveId } });

    return NextResponse.json({ message: 'Leave removed successfully' });
  } catch (error) {
    console.error('Leave DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
