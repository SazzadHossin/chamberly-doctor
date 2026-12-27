import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET(req: Request, { params }: { params: Promise<{ appointmentId: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const user = await verifyUserSession(token);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { appointmentId } = await params;

    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: user.userId },
      select: { id: true }
    });
    
    if (!docProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }
    const doctorId = docProfile.id;

    // Check if appointment exists and belongs to this doctor
    const appointment = await prisma.appointments.findFirst({
      where: { id: appointmentId, doctor_id: doctorId },
      include: {
        patient_profiles: true,
      }
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // Try to find existing prescription
    let prescription = await prisma.prescriptions.findUnique({
      where: { appointment_id: appointmentId },
    });

    if (!prescription) {
      // Return empty structured template if it doesn't exist yet
      prescription = {
        id: '',
        appointment_id: appointmentId,
        patient_id: appointment.patient_id,
        doctor_id: doctorId,
        chamber_id: appointment.chamber_id,
        symptoms: [],
        diagnosis: [],
        medicines: [],
        investigations: [],
        advice: [],
        status: 'draft',
      } as any;
    }

    return NextResponse.json({
      prescription,
      patient: appointment.patient_profiles
    });
  } catch (error: any) {
    console.error('Fetch prescription error:', error);
    return NextResponse.json({ error: 'Failed to fetch prescription' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ appointmentId: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    
    const user = await verifyUserSession(token);
    if (!user || user.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { appointmentId } = await params;
    const body = await req.json();

    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: user.userId },
      select: { id: true }
    });
    
    if (!docProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }
    const doctorId = docProfile.id;

    // Verify appointment ownership
    const appointment = await prisma.appointments.findFirst({
      where: { id: appointmentId, doctor_id: doctorId },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // Upsert the prescription
    const saved = await prisma.prescriptions.upsert({
      where: { appointment_id: appointmentId },
      create: {
        appointment_id: appointmentId,
        patient_id: appointment.patient_id,
        doctor_id: doctorId,
        chamber_id: appointment.chamber_id,
        symptoms: body.symptoms || [],
        diagnosis: body.diagnosis || [],
        medicines: body.medicines || [],
        investigations: body.investigations || [],
        advice: body.advice || [],
        status: body.status || 'draft',
      },
      update: {
        symptoms: body.symptoms || [],
        diagnosis: body.diagnosis || [],
        medicines: body.medicines || [],
        investigations: body.investigations || [],
        advice: body.advice || [],
        status: body.status || 'draft',
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ success: true, prescription: saved });
  } catch (error: any) {
    console.error('Save prescription error:', error);
    if (error.message && error.message.includes('immutable')) {
      return NextResponse.json({ error: 'This prescription is already completed and cannot be edited.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to save prescription' }, { status: 500 });
  }
}
