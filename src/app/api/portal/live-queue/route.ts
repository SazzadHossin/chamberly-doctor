export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { getDhakaDateBoundaries } from '@/lib/date-utils';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ liveQueues: [] });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ liveQueues: [] });
    }

    const patientProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
    });
    if (!patientProfile) return NextResponse.json({ liveQueues: [] });

    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
    });

    const allPatientProfileIds = [
      patientProfile.id,
      ...dependents.map((d) => d.dependent_patient_profile_id),
    ];

    const { todayStart, todayEnd } = getDhakaDateBoundaries();

    // 1. Fetch today's appointments (scheduled + completed) for this patient that have a queue token.
    //    We include 'completed' so the patient's card stays visible after the doctor
    //    marks the consultation done — showing a "done" state instead of disappearing.
    const appointments = await prisma.appointments.findMany({
      where: {
        patient_id: { in: allPatientProfileIds },
        status: { in: ['scheduled', 'completed'] },
        appointment_date: {
          gte: todayStart,
          lte: todayEnd,
        },
        queue_tokens: {
          // Must have a token, and token must not be cancelled
          is: { status: { not: 'cancelled' } },
        },
      },
      include: {
        chambers: {
          select: { name: true, address: true },
        },
        queue_tokens: {
          select: { id: true, token_number: true, status: true },
        },
        patient_profiles: {
          select: { full_name: true },
        },
      },
    });


    if (appointments.length === 0) {
      return NextResponse.json({ liveQueues: [] });
    }

    // 2. Fetch Doctor details for these appointments
    const doctorIds = [...new Set(appointments.map((a) => a.doctor_id))];
    const doctorProfiles = await prisma.doctor_profiles.findMany({
      where: { id: { in: doctorIds } },
      include: {
        users_doctor_profiles_user_idTousers: { select: { full_name: true } },
        specialties: { select: { name: true } },
      },
    });

    const doctorMap = new Map(
      doctorProfiles.map((d) => [
        d.id,
        {
          nameEn: d.users_doctor_profiles_user_idTousers?.full_name || '',
          nameBn: d.full_name_bn || d.users_doctor_profiles_user_idTousers?.full_name || '',
          specialty: d.specialties?.name || 'General Physician',
          slug: d.user_id,
        },
      ])
    );

    // 3. Fetch currently serving token and delay for the relevant chambers today
    const chamberIds = [...new Set(appointments.map((a) => a.chamber_id))];
    const currentTokens = await prisma.queue_tokens.findMany({
      where: {
        chamber_id: { in: chamberIds },
        date: { gte: todayStart, lte: todayEnd },
        status: 'in_chamber',
      },
      select: {
        chamber_id: true,
        token_number: true,
      },
    });

    const currentTokenMap = new Map(
      currentTokens.map((t) => [t.chamber_id, t.token_number])
    );

    const tokenCounters = await prisma.token_counters.findMany({
      where: {
        chamber_id: { in: chamberIds },
        date: { gte: todayStart, lte: todayEnd },
      },
      select: {
        chamber_id: true,
        delay_minutes: true,
      }
    });

    const delayMap = new Map(
      tokenCounters.map(c => [c.chamber_id, c.delay_minutes])
    );

    // 4. Map to final response
    const liveQueues = appointments.map((app) => {
      const doctor = doctorMap.get(app.doctor_id);
      
      return {
        id: app.id,
        doctorSlug: doctor?.slug || app.doctor_id,
        doctorNameEn: doctor?.nameEn || null,
        doctorNameBn: doctor?.nameBn || null,
        doctorSpecialty: doctor?.specialty || 'General Physician',
        chamberNameEn: app.chambers?.name || null,
        chamberNameBn: app.chambers?.name || null,
        chamberAddressEn: app.chambers?.address || null,
        chamberAddressBn: app.chambers?.address || null,
        slotTime: app.appointment_date.toISOString(),
        status: app.status,
        currentTokenBeingSeen: currentTokenMap.get(app.chamber_id) ?? null,
        delayMinutes: delayMap.get(app.chamber_id) || 0,
        token: app.queue_tokens
          ? {
              id: app.queue_tokens.id,
              tokenNumber: app.queue_tokens.token_number,
              status: app.queue_tokens.status,
            }
          : null,
      };
    });

    return NextResponse.json({ liveQueues });
  } catch (error) {
    console.error('Portal live-queue API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
