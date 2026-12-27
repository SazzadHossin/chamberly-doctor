import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ patient_id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { patient_id } = await params;
    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorId = payload.doctorId;
    if (payload.role === 'doctor' && !effectiveDoctorId) {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (docProfile) effectiveDoctorId = docProfile.id;
    } else if (payload.role === 'assistant') {
      const asst = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true },
      });
      if (asst) effectiveDoctorId = asst.doctor_id;
    }

    const appointmentsWhere: any = { patient_id };
    if (effectiveDoctorId) {
      appointmentsWhere.doctor_id = effectiveDoctorId;
    }

    // Verify doctor has consultation or appointment relationship with this patient
    const hasRelation = await rlsPrisma.appointments.findFirst({
      where: appointmentsWhere,
      select: { id: true },
    });

    if (!hasRelation && payload.role !== 'admin') {
      return NextResponse.json({ error: 'Patient not found or access denied' }, { status: 404 });
    }

    // Fetch patient profile
    const patient = await rlsPrisma.patient_profiles.findUnique({
      where: { id: patient_id }
    });

    if (!patient) {
      return NextResponse.json({ error: 'Patient not found or access denied' }, { status: 404 });
    }

    // Fetch appointment history scoped strictly to this doctor
    const appointments = await rlsPrisma.appointments.findMany({
      where: appointmentsWhere,
      include: {
        chambers: {
          select: { 
            name: true,
            doctor_profiles: {
              select: { users_doctor_profiles_user_idTousers: { select: { full_name: true } }, specialties: true }
            }
          }
        },
        prescriptions: true,
        consultation_billings: true
      },
      orderBy: { appointment_date: 'desc' }
    });

    return NextResponse.json({ patient, appointments });

  } catch (error) {
    console.error('Fetch Patient History Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
