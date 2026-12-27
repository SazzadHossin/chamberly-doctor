export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ appointments: [] });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ appointments: [] });
    }

    // Step 1: Get the patient profile by user_id
    const patientProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
    });

    if (!patientProfile) {
      return NextResponse.json({ appointments: [] });
    }

    // Step 2: Get all family member profile IDs (dependents)
    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
      include: {
        patient_profiles: true,
      },
    });

    // Collect all patient profile IDs: self + family members
    const allPatientProfileIds = [
      patientProfile.id,
      ...dependents.map((d) => d.dependent_patient_profile_id),
    ];

    // Step 3: Fetch all appointments for these patient profiles
    const appointments = await prisma.appointments.findMany({
      where: {
        patient_id: { in: allPatientProfileIds },
        status: { in: ['scheduled', 'completed', 'cancelled', 'no_show'] },
      },
      include: {
        patient_profiles: {
          select: {
            id: true,
            full_name: true,
          },
        },
        chambers: {
          select: {
            id: true,
            name: true,
            address: true,
          },
        },
        queue_tokens: {
          select: {
            id: true,
            token_number: true,
            status: true,
          },
        },
        consultation_billings: {
          select: {
            net_amount: true,
            payment_status: true,
          },
        },
      },
      orderBy: {
        appointment_date: 'desc',
      },
    });

    if (appointments.length === 0) {
      return NextResponse.json({ appointments: [] });
    }

    // Step 4: Get all unique doctor IDs to fetch their names
    const doctorIds = [...new Set(appointments.map((a) => a.doctor_id))];

    const doctorProfiles = await prisma.doctor_profiles.findMany({
      where: { id: { in: doctorIds } },
      include: {
        users_doctor_profiles_user_idTousers: {
          select: { full_name: true },
        },
        specialties: {
          select: { name: true },
        },
      },
    });

    const doctorMap = new Map(
      doctorProfiles.map((d) => [
        d.id,
        {
          nameEn: d.users_doctor_profiles_user_idTousers?.full_name || '',
          nameBn: d.full_name_bn || d.users_doctor_profiles_user_idTousers?.full_name || '',
          specialty: d.specialties?.name || 'General Physician',
          photoUrl: d.photo_url || null,
          slug: d.user_id,
        },
      ])
    );

    // Step 5: Get current queue token being served for each chamber today
    const chamberIds = [...new Set(appointments.map((a) => a.chamber_id))];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const currentTokens = await prisma.queue_tokens.findMany({
      where: {
        chamber_id: { in: chamberIds },
        date: { gte: today },
        status: 'in_chamber',
      },
      select: {
        chamber_id: true,
        token_number: true,
        date: true,
      },
    });

    const currentTokenMap = new Map(
      currentTokens.map((t) => [t.chamber_id, t.token_number])
    );

    // Step 6: Build the response
    const result = appointments.map((app) => {
      const doctor = doctorMap.get(app.doctor_id);
      const isFamily = app.patient_id !== patientProfile.id;
      const familyMemberName = isFamily
        ? app.patient_profiles?.full_name || null
        : null;

      // Find the family member relationship label
      let familyRelationship: string | null = null;
      if (isFamily) {
        const dep = dependents.find(
          (d) => d.dependent_patient_profile_id === app.patient_id
        );
        familyRelationship = dep?.relationship || null;
      }

      return {
        id: app.id,
        doctorSlug: doctor?.slug || app.doctor_id,
        doctorNameEn: doctor?.nameEn || null,
        doctorNameBn: doctor?.nameBn || null,
        doctorSpecialty: doctor?.specialty || 'General Physician',
        doctorPhotoUrl: doctor?.photoUrl || null,
        chamberNameEn: app.chambers?.name || null,
        chamberNameBn: app.chambers?.name || null,
        chamberAddressEn: app.chambers?.address || null,
        chamberAddressBn: app.chambers?.address || null,
        slotTime: app.appointment_date?.toISOString(),
        status: app.status,
        serialNumber: app.serial_number,
        visitType: app.visit_type,
        isForFamilyMember: isFamily,
        patientName: isFamily ? familyMemberName : null,
        familyRelationship,
        currentTokenBeingSeen: currentTokenMap.get(app.chamber_id) ?? null,
        token: app.queue_tokens
          ? {
              id: app.queue_tokens.id,
              tokenNumber: app.queue_tokens.token_number,
              status: app.queue_tokens.status,
            }
          : null,
        billing: app.consultation_billings
          ? {
              total: Number(app.consultation_billings.net_amount),
              status: app.consultation_billings.payment_status,
            }
          : null,
      };
    });

    return NextResponse.json({ appointments: result });
  } catch (error) {
    console.error('Portal appointments API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
