import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyUserSession } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';

const addDoctorSchema = z.object({
  fullName: z.string().min(2, 'Name is required'),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(10, 'Invalid phone number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  specialty: z.string().min(2, 'Specialty is required'),
  bmdcNumber: z.string().min(2, 'BMDC number is required'),
  degrees: z.string().optional(),
  chamberName: z.string().min(2, 'Chamber name is required'),
  chamberAddress: z.string().min(5, 'Chamber address is required'),
});

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const result = addDoctorSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const data = result.data;
    const passwordHash = await hashPassword(data.password);

    if (data.email) {
      const existingUser = await prisma.users.findUnique({
        where: { email: data.email },
      });
      if (existingUser) {
        return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
      }
    }

    const normalizedPhone = normalizePhone(data.phone);
    if (!normalizedPhone) {
      return NextResponse.json({ error: 'Invalid Bangladeshi mobile number' }, { status: 400 });
    }

    const existingUser = await prisma.users.findUnique({
      where: { mobile: normalizedPhone },
    });

    if (existingUser) {
      return NextResponse.json({ error: 'Phone number already registered' }, { status: 409 });
    }

    // Process Transaction
    const transactionResult = await prisma.$transaction(async (tx) => {
      // 1. Create User
      const user = await tx.users.create({
        data: {
          mobile: normalizedPhone,
          email: data.email || null,
          password_hash: passwordHash,
          full_name: data.fullName,
          role: 'doctor',
          is_active: true,
        },
      });

      // Find or create specialty
      let specialtyRecord = await tx.specialties.findFirst({
        where: { name: { equals: data.specialty, mode: 'insensitive' } }
      });
      if (!specialtyRecord) {
        specialtyRecord = await tx.specialties.create({
          data: { name: data.specialty }
        });
      }

      // Generate public doctor code (CHD-XXXX)
      const randomCode = Math.floor(1000 + Math.random() * 9000);

      // 2. Create Doctor Profile (Claimed since all info is provided)
      const profile = await tx.doctor_profiles.create({
        data: {
          user_id: user.id,
          specialty_id: specialtyRecord.id,
          bmdc_reg_number: data.bmdcNumber,
          degrees: data.degrees || 'MBBS',
          verified_by_admin_id: payload.userId,
          verification_status: 'approved',
          verified_at: new Date(),
        },
      });

      // 3. Create Chamber
      await tx.chambers.create({
        data: {
          doctor_id: profile.id,
          name: data.chamberName,
          address: data.chamberAddress,
          city: 'Dhaka', // Default or need to be added to schema
          phone: normalizedPhone,
          consultation_fee: 1000,
          followup_fee: 500,
        },
      });

      // 4. Create Subscription
      const plan = await tx.subscription_plans.findFirst({
        where: { code: 'solo_basic' }
      }) || await tx.subscription_plans.findFirst();
      
      if (plan) {
        const trialStart = new Date();
        const trialEnd = new Date(trialStart.getTime() + 30 * 24 * 60 * 60 * 1000);
        await tx.subscriptions.create({
          data: {
            doctor_id: profile.id,
            plan_id: plan.id,
            status: 'active',
            current_period_start: trialStart,
            current_period_end: trialEnd,
          },
        });
      }

      return { userId: user.id };
    });

    return NextResponse.json(
      {
        message: 'Doctor account created and activated successfully.',
        userId: transactionResult.userId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Admin add doctor error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: 'Internal server error', message },
      { status: 500 }
    );
  }
}
