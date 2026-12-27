export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch appointment details and live queue status ───────────────────
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Authenticate the caller
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('token')?.value;
    if (!tokenCookie) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(tokenCookie);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get patient profile by user_id
    const patientProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
    });

    // Also get dependents (family members)
    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
    });

    const allPatientProfileIds = patientProfile
      ? [patientProfile.id, ...dependents.map((d) => d.dependent_patient_profile_id)]
      : [];

    const appointment = await prisma.appointments.findUnique({
      where: { id },
      include: {
        chambers: {
          select: { id: true, name: true, address: true },
        },
        queue_tokens: {
          select: { id: true, token_number: true, status: true },
        },
        consultation_billings: {
          select: { net_amount: true, payment_status: true },
        },
        prescriptions: {
          select: { id: true, status: true },
        },
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // Enforce ownership — patients may only view their own or family appointments
    if (!allPatientProfileIds.includes(appointment.patient_id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get doctor info
    const doctorProfile = await prisma.doctor_profiles.findUnique({
      where: { id: appointment.doctor_id },
      include: {
        users_doctor_profiles_user_idTousers: { select: { full_name: true } },
        specialties: { select: { name: true } },
      },
    });

    // Get live queue status for this chamber today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const currentToken = await prisma.queue_tokens.findFirst({
      where: {
        chamber_id: appointment.chamber_id,
        date: { gte: today },
        status: 'in_chamber',
      },
      select: { token_number: true },
    });

    const myTokenNumber = appointment.queue_tokens?.token_number ?? null;
    const currentServing = currentToken?.token_number ?? 0;
    const patientsAhead =
      myTokenNumber != null && currentServing > 0
        ? Math.max(0, myTokenNumber - currentServing)
        : myTokenNumber != null
        ? myTokenNumber - 1
        : 0;

    // Estimate wait time based on consultation duration from schedule
    const schedule = await prisma.doctor_schedules.findFirst({
      where: {
        chamber_id: appointment.chamber_id,
        doctor_id: appointment.doctor_id,
        deleted_at: null,
      },
      select: { consultation_duration: true },
    });
    const durationMinutes = schedule?.consultation_duration ?? 15;
    const estimatedWaitMinutes = patientsAhead * durationMinutes;

    const queueRefreshRate = 5;

    return NextResponse.json({
      appointment: {
        id: appointment.id,
        doctorSlug: doctorProfile?.user_id || appointment.doctor_id,
        doctorNameEn: doctorProfile?.users_doctor_profiles_user_idTousers?.full_name || null,
        doctorNameBn: doctorProfile?.full_name_bn || doctorProfile?.users_doctor_profiles_user_idTousers?.full_name || null,
        doctorSpecialty: doctorProfile?.specialties?.name || 'General Physician',
        doctorPhotoUrl: doctorProfile?.photo_url || null,
        chamberId: appointment.chamber_id,
        chamberNameEn: appointment.chambers?.name || null,
        chamberNameBn: appointment.chambers?.name || null,
        chamberAddressEn: appointment.chambers?.address || null,
        chamberAddressBn: appointment.chambers?.address || null,
        slotTime: appointment.appointment_date?.toISOString(),
        status: appointment.status,
        serialNumber: appointment.serial_number,
        visitType: appointment.visit_type,
        token: appointment.queue_tokens
          ? {
              id: appointment.queue_tokens.id,
              tokenNumber: appointment.queue_tokens.token_number,
              status: appointment.queue_tokens.status,
            }
          : null,
        billing: appointment.consultation_billings
          ? {
              total: Number(appointment.consultation_billings.net_amount),
              paymentStatus: appointment.consultation_billings.payment_status,
            }
          : null,
        hasPrescription: !!appointment.prescriptions,
        prescriptionId: appointment.prescriptions?.id || null,
      },
      liveQueue: {
        currentServing,
        myToken: myTokenNumber,
        patientsAhead,
        estimatedWaitMinutes,
        isPaused: false,
      },
      queueRefreshRate,
    });
  } catch (error) {
    console.error('Portal appointment detail error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
