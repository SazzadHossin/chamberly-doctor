import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5, 'Rating must be between 1 and 5'),
  recommend: z.boolean(),
  note: z.string().max(1000, 'Note cannot exceed 1000 characters').optional().or(z.literal('')),
  appointmentId: z.string().min(1, 'Appointment ID is required'),
});

// GET: Retrieve feedbacks list for a doctor
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);

    const doctor = await prisma.doctor_profiles.findFirst({
      where: isUuid
        ? { OR: [{ user_id: slug }, { id: slug }] }
        : { bmdc_reg_number: { equals: slug, mode: 'insensitive' } },
      select: { id: true },
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    const reviews = await prisma.appointment_reviews.findMany({
      where: { doctor_id: doctor.id },
      include: {
        patient_profiles: {
          select: { full_name: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    const feedbacks = reviews.map((r) => {
      const nameParts = (r.patient_profiles?.full_name || 'Patient').trim().split(' ');
      const displayName = nameParts.length > 1 ? `${nameParts[0]} ${nameParts[nameParts.length - 1][0]}.` : nameParts[0];
      return {
        id: r.id,
        rating: r.rating,
        recommend: r.rating >= 4,
        note: r.feedback || '',
        createdAt: r.created_at.toISOString(),
        patientName: displayName,
      };
    });

    return NextResponse.json({ feedbacks });
  } catch (error) {
    console.error('Fetch doctor feedbacks error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST: Add or update feedback/rating for a doctor
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Log in to leave a review' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized: Patient account required' }, { status: 403 });
    }

    const { slug } = await params;
    const body = await request.json();
    const result = feedbackSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);
    const doctor = await prisma.doctor_profiles.findFirst({
      where: isUuid
        ? { OR: [{ user_id: slug }, { id: slug }] }
        : { bmdc_reg_number: { equals: slug, mode: 'insensitive' } },
      select: { id: true },
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    let patientProfileId = payload.patientProfileId;
    if (!patientProfileId) {
      const patProfile = await prisma.patient_profiles.findFirst({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (patProfile) patientProfileId = patProfile.id;
    }

    if (!patientProfileId) {
      return NextResponse.json({ error: 'Patient profile not found' }, { status: 404 });
    }

    // Verify appointment was completed by this patient with this doctor
    const appointment = await prisma.appointments.findFirst({
      where: {
        id: result.data.appointmentId,
        doctor_id: doctor.id,
        patient_id: patientProfileId,
        status: 'completed',
      },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: 'Reviews can only be submitted for completed consultations with this doctor' },
        { status: 403 }
      );
    }

    // Persist review to appointment_reviews table
    const review = await prisma.appointment_reviews.upsert({
      where: { appointment_id: appointment.id },
      create: {
        appointment_id: appointment.id,
        doctor_id: doctor.id,
        patient_id: patientProfileId,
        rating: result.data.rating,
        feedback: result.data.note || null,
      },
      update: {
        rating: result.data.rating,
        feedback: result.data.note || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Feedback submitted successfully',
      feedback: {
        id: review.id,
        rating: review.rating,
        note: review.feedback,
      },
    });
  } catch (error) {
    console.error('Submit feedback error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
