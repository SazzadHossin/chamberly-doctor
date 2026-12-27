import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized. No token.' }, { status: 401 });
    }

    const session = await verifyUserSession(token);
    if (!session || session.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized. Must be a patient.' }, { status: 401 });
    }

    // Find the primary patient profile
    const myProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: session.userId },
      select: { id: true, full_name: true },
    });

    if (!myProfile) {
      return NextResponse.json({ records: [] });
    }

    // Find all family members
    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: session.userId },
      select: { dependent_patient_profile_id: true, relationship: true },
    });

    const allPatientIds = [
      myProfile.id,
      ...dependents.map((d) => d.dependent_patient_profile_id),
    ];

    const prescriptions = await prisma.prescriptions.findMany({
      where: { patient_id: { in: allPatientIds } },
      orderBy: { created_at: 'desc' },
      include: {
        appointments: {
          include: {
            patient_profiles: true,
            chambers: {
              include: {
                doctor_profiles: {
                  include: { users_doctor_profiles_user_idTousers: true, specialties: true }
                }
              }
            }
          }
        },
      }
    });

    // We can map relationship names if needed
    const dependentMap = new Map(
      dependents.map(d => [d.dependent_patient_profile_id, d.relationship])
    );

    const formattedRecords = prescriptions.map((p: any) => {
      const doc = p.appointments?.chambers?.doctor_profiles?.users_doctor_profiles_user_idTousers;
      const spec = p.appointments?.chambers?.doctor_profiles?.specialties;
      const patient = p.appointments?.patient_profiles;
      
      const isPrimary = patient?.id === myProfile.id;
      const relationship = isPrimary ? 'Self' : (dependentMap.get(patient?.id) || 'Family Member');

      return {
        id: p.id,
        created_at: p.created_at,
        doctorNameEn: doc?.full_name || '',
        doctorNameBn: doc?.full_name || '',
        specialty: spec?.name || '',
        patientName: patient?.full_name || '',
        relationship: relationship,
        isPrimary: isPrimary,
        diagnoses: p.diagnosis || [], // mapped from diagnosis JSON array
      };
    });

    return NextResponse.json({ records: formattedRecords });
  } catch (error) {
    console.error('Error fetching patient records:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
