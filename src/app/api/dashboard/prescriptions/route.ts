import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const appointmentId = searchParams.get('appointment_id');
    const prescriptionId = searchParams.get('id');

    if (!appointmentId && !prescriptionId) {
      return NextResponse.json({ error: 'appointment_id or id is required' }, { status: 400 });
    }

    let effectiveDoctorId = payload.doctorId;
    const rlsPrisma = getPrismaWithRls(payload);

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

    const whereClause: any = appointmentId ? { appointment_id: appointmentId } : { id: prescriptionId! };
    if (effectiveDoctorId) {
      whereClause.doctor_id = effectiveDoctorId;
    }

    const prescription = await rlsPrisma.prescriptions.findFirst({
      where: whereClause,
      include: {
        appointments: {
          include: { 
            chambers: true,
            patient_profiles: true,
          }
        }
      },
    });

    if (!prescription) {
      return NextResponse.json({ error: 'Prescription not found or access denied' }, { status: 404 });
    }

    return NextResponse.json({ prescription });
  } catch (error) {
    console.error('GET prescription API error:', error);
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

    if (payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Forbidden: Only licensed doctors can issue and sign medical prescriptions' }, { status: 403 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const docProfile = await rlsPrisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true }
    });
    if (!docProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }
    const doctorId = docProfile.id;

    if (!doctorId) {
      return NextResponse.json({ error: 'Doctor context missing' }, { status: 400 });
    }

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    const body = await request.json();
    const { 
      appointment_id, 
      symptoms = [], 
      diagnosis = [], 
      advice = [], 
      follow_up_date = null,
      medicines = [],
      investigations = [] 
    } = body;

    if (!appointment_id) {
      return NextResponse.json({ error: 'appointment_id is required' }, { status: 400 });
    }

    const appt = await rlsPrisma.appointments.findUnique({
      where: { id: appointment_id },
      select: { patient_id: true, chamber_id: true }
    });

    if (!appt) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    const result = await rlsPrisma.$transaction(async (tx) => {
      let rx = await tx.prescriptions.findFirst({
        where: { appointment_id },
      });

      if (rx) {
        rx = await tx.prescriptions.update({
          where: { id: rx.id },
          data: {
            symptoms,
            diagnosis,
            advice,
            medicines,
            investigations,
            follow_up_date: follow_up_date ? new Date(follow_up_date) : null,
          },
        });
      } else {
        rx = await tx.prescriptions.create({
          data: {
            doctor_id: doctorId,
            chamber_id: appt.chamber_id,
            patient_id: appt.patient_id,
            appointment_id: appointment_id,
            symptoms,
            diagnosis,
            advice,
            medicines,
            investigations,
            follow_up_date: follow_up_date ? new Date(follow_up_date) : null,
          },
        });
      }

      return await tx.prescriptions.findUnique({
        where: { id: rx.id },
      });
    });

    return NextResponse.json({
      message: 'Prescription saved successfully',
      prescription: result,
    });
  } catch (error) {
    console.error('POST prescription API error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}
