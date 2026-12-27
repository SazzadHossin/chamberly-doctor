import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { generateToken, verifyUserSession } from '@/lib/auth';

const scheduleItemSchema = z.object({
  day: z.number().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  consultationDuration: z.number().min(1).optional(),
  bufferTime: z.number().min(0).optional(),
});

const setupSchema = z.object({
  experience: z.number().min(0).optional(),
  education: z.string().min(2),
  about: z.string().optional(),
  chamberName: z.string().min(2),
  chamberNameBn: z.string().optional(),
  chamberAddress: z.string().min(5),
  chamberAddressBn: z.string().optional(),
  firstVisitFee: z.number().min(0),
  followUpFee: z.number().min(0),
  schedules: z.array(scheduleItemSchema).min(1, 'At least one working day schedule is required'),
  bmdcCertificateUrl: z.string().optional(),
  nidScanUrl: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized: Initial setup is only accessible by doctors' }, { status: 403 });
    }

    // Only doctor can perform the initial setup
    const doctorUserId = payload.userId;

    const body = await request.json();
    const result = setupSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const data = result.data;

    // Get a default specialty if not provided
    const specialty = await prisma.specialties.findFirst();
    if (!specialty) {
      return NextResponse.json({ error: 'No specialties found in the database. Please seed.' }, { status: 500 });
    }

    // Perform database setup atomically
    const setupResult = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Upsert Doctor Profile details
      const profile = await tx.doctor_profiles.upsert({
        where: { user_id: doctorUserId },
        create: {
          user_id: doctorUserId,
          specialty_id: specialty.id,
          bmdc_reg_number: `BMDC-${Date.now()}`, // mock for now
          degrees: data.education,
          bio: data.about || null,
          bmdc_url: data.bmdcCertificateUrl || null,
          nid_url: data.nidScanUrl || null,
          verification_status: 'pending',
        },
        update: {
          degrees: data.education,
          bio: data.about || null,
          bmdc_url: data.bmdcCertificateUrl || null,
          nid_url: data.nidScanUrl || null,
        },
      });

      // 2. Create or Update Chamber idempotently with actual doctor_profiles.id
      const user = await tx.users.findUnique({ where: { id: doctorUserId } });
      const userPhone = user?.mobile || '01700000000';
      const cleanChamberName = data.chamberName.trim();

      // Check if this doctor already has an active chamber with this name
      let chamber = await tx.chambers.findFirst({
        where: {
          doctor_id: profile.id,
          name: { equals: cleanChamberName, mode: 'insensitive' },
          deleted_at: null,
        },
      });

      if (chamber) {
        // Update existing chamber details instead of duplicating
        chamber = await tx.chambers.update({
          where: { id: chamber.id },
          data: {
            address: data.chamberAddress.trim(),
            phone: userPhone,
            consultation_fee: data.firstVisitFee,
            followup_fee: data.followUpFee,
          },
        });

        // Delete old schedules for this chamber before recreating to prevent duplicate schedules
        await tx.doctor_schedules.deleteMany({
          where: { chamber_id: chamber.id, doctor_id: profile.id },
        });
      } else {
        chamber = await tx.chambers.create({
          data: {
            doctor_id: profile.id, // Strictly uses doctor_profiles.id
            name: cleanChamberName,
            address: data.chamberAddress.trim(),
            city: 'Dhaka', // Defaulting since old schema didn't have it
            phone: userPhone,
            consultation_fee: data.firstVisitFee,
            followup_fee: data.followUpFee,
          },
        });
      }

      // 3. Create schedules for the chamber
      const schedulePromises = data.schedules.map((sch) => {
        // Construct valid Date/Time objects for start_time and end_time
        // Assuming time is in "HH:MM"
        const startDate = new Date(`1970-01-01T${sch.startTime}:00Z`);
        const endDate = new Date(`1970-01-01T${sch.endTime}:00Z`);

        const totalMins = Math.max(1, (endDate.getTime() - startDate.getTime()) / 60000);
        const slotDuration = (Number(sch.consultationDuration) || 15) + (Number(sch.bufferTime) || 0);
        const calculatedMaxPatients = Math.max(1, Math.floor(totalMins / Math.max(1, slotDuration)));

        return tx.doctor_schedules.create({
          data: {
            chamber_id: chamber.id,
            doctor_id: profile.id, // Strictly uses doctor_profiles.id
            day_of_week: sch.day,
            start_time: startDate,
            end_time: endDate,
            max_patients: calculatedMaxPatients,
            consultation_duration: Math.max(1, Number(sch.consultationDuration) || 15),
            buffer_time: Math.max(0, Number(sch.bufferTime) || 0),
          },
        });
      });
      await Promise.all(schedulePromises);

      // (Documents and Verification Logs removed in new schema)

      return { profile, chamber };
    });

    const newToken = generateToken({
      userId: payload.userId,
      email: payload.email,
      phone: payload.phone,
      role: payload.role,
      tenantId: payload.tenantId, // Keeping for frontend compatibility if needed
      doctorId: setupResult.profile.id,
      isOnboarded: false,
      hasCompletedSetup: true,
      name: payload.name,
    }, '7d');

    const response = NextResponse.json({
      message: 'Onboarding setup completed successfully',
      chamberId: setupResult.chamber.id,
      doctorId: setupResult.profile.id,
    });

    response.cookies.set({
      name: 'token',
      value: newToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (error) {
    console.error('Onboarding API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
