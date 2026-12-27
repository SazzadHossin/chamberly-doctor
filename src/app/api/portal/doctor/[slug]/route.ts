import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);

    // Retrieve doctor profile by user_id or profile id if UUID, else by bmdc_reg_number
    const whereClause: any = isUuid
      ? { OR: [{ user_id: slug }, { id: slug }] }
      : { bmdc_reg_number: { equals: slug, mode: 'insensitive' } };

    const doctor = await prisma.doctor_profiles.findFirst({
      where: whereClause,
      include: {
        users_doctor_profiles_user_idTousers: true,
        specialties: true,
        chambers: {
          where: { deleted_at: null },
          include: {
            doctor_schedules: {
              where: { deleted_at: null },
            },
          },
        },
      },
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found or inactive' }, { status: 404 });
    }

    const chambers = doctor.chambers || [];

    // Fetch confirmed/completed appointments for the next 7 days to calculate booked slots
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7, 23, 59, 59);

    const bookedAppointments = await prisma.appointments.findMany({
      where: {
        doctor_id: doctor.id,
        appointment_date: {
          gte: startOfToday,
          lte: endOfWeek,
        },
        status: { in: ['scheduled', 'completed'] },
      },
      select: {
        appointment_date: true,
        chamber_id: true,
      },
    });

    const doctorLeaves = await prisma.doctor_leaves.findMany({
      where: {
        doctor_id: doctor.id,
        start_date: { gte: startOfToday },
      },
    });

    const leaveDates: string[] = doctorLeaves.map((l) => l.start_date.toISOString().split('T')[0]);

    const reviewAgg = await prisma.appointment_reviews.aggregate({
      where: { doctor_id: doctor.id },
      _count: { id: true },
      _avg: { rating: true },
    });
    const totalFeedbacks = reviewAgg._count.id;
    const avgRating = reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : 0;
    const positiveReviews = await prisma.appointment_reviews.count({
      where: { doctor_id: doctor.id, rating: { gte: 4 } },
    });
    const recommendPercentage = totalFeedbacks > 0 ? Math.round((positiveReviews / totalFeedbacks) * 100) : 100;

    const recentReviews = await prisma.appointment_reviews.findMany({
      where: { doctor_id: doctor.id },
      take: 5,
      orderBy: { created_at: 'desc' },
      include: {
        patient_profiles: {
          select: { full_name: true },
        },
      },
    });

    const reviews = recentReviews.map((r) => {
      const nameParts = (r.patient_profiles?.full_name || 'Patient').trim().split(' ');
      const displayName = nameParts.length > 1 ? `${nameParts[0]} ${nameParts[nameParts.length - 1][0]}.` : nameParts[0];
      return {
        id: r.id,
        rating: r.rating,
        feedback: r.feedback,
        date: r.created_at.toISOString(),
        patientName: displayName,
      };
    });

function formatTimeToHHMM(val: any): string {
  if (!val) return "";
  if (typeof val === "string") {
    if (val.includes("T")) {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        const h = d.getUTCHours().toString().padStart(2, "0");
        const m = d.getUTCMinutes().toString().padStart(2, "0");
        return `${h}:${m}`;
      }
    }
    const match12 = val.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      let h = parseInt(match12[1], 10);
      const m = match12[2];
      const period = match12[3].toUpperCase();
      if (period === "PM" && h < 12) h += 12;
      if (period === "AM" && h === 12) h = 0;
      return `${h.toString().padStart(2, "0")}:${m}`;
    }
    if (/^\d{1,2}:\d{2}$/.test(val.trim())) {
      const parts = val.trim().split(":");
      return `${parts[0].padStart(2, "0")}:${parts[1]}`;
    }
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    const h = val.getUTCHours().toString().padStart(2, "0");
    const m = val.getUTCMinutes().toString().padStart(2, "0");
    return `${h}:${m}`;
  }
  return "";
}

    return NextResponse.json({
      doctor: {
        userId: doctor.user_id,
        slug: doctor.user_id,
        doctorCode: doctor.bmdc_reg_number || '',
        fullNameEn: doctor.users_doctor_profiles_user_idTousers?.full_name || null,
        fullNameBn: doctor.full_name_bn || doctor.users_doctor_profiles_user_idTousers?.full_name || null,
        specialty: doctor.specialties?.name || 'General Physician',
        experience: doctor.experience_years ? String(doctor.experience_years) : '',
        education: doctor.degrees,
        about: doctor.bio,
        photoUrl: doctor.photo_url || null,
        consultationLanguages: [],
        bmdcVerified: doctor.verification_status === 'approved',
        tenantId: '',
        rating: avgRating,
        recommendationRate: recommendPercentage,
        reviewsCount: totalFeedbacks,
      },
      chambers: chambers.map(chamber => ({
        id: chamber.id,
        nameEn: chamber.name,
        nameBn: chamber.name,
        addressEn: chamber.address,
        addressBn: chamber.address,
        firstVisitFee: Number(chamber.consultation_fee),
        followUpFee: Number(chamber.followup_fee),
        schedules: chamber.doctor_schedules.map((s) => ({
          day: s.day_of_week,
          startTime: formatTimeToHHMM(s.start_time),
          endTime: formatTimeToHHMM(s.end_time),
          maxPatients: s.max_patients,
          consultationDuration: s.consultation_duration ?? 15,
          bufferTime: s.buffer_time ?? 0,
        })),
      })),
      bookedSlots: bookedAppointments.map((a) => ({
        date: a.appointment_date.toISOString().split('T')[0],
        chamberId: a.chamber_id,
      })),
      leaveDates,
      reviews,
    });
  } catch (error) {
    console.error('Portal doctor detail error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
