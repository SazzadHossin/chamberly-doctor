import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

// Validation schemas
const registerDoctorSchema = z.object({
  role: z.literal('doctor'),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(10, 'Invalid phone number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(2, 'Name is required'),
  specialtyId: z.string().uuid('Specialty is required'),
  bmdcNumber: z.string().min(2, 'BMDC number is required'),
  chamberName: z.string().min(2, 'Chamber name is required'),
  chamberAddress: z.string().min(5, 'Chamber address is required'),
});

const registerPatientSchema = z.object({
  role: z.literal('patient'),
  phone: z.string().min(10, 'Invalid phone number'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullNameEn: z.string().optional(),
  fullNameBn: z.string().optional(),
  otp: z.string().length(6, 'OTP must be exactly 6 digits'),
  termsAccepted: z.boolean().refine((val) => val === true, {
    message: 'You must accept the terms and conditions',
  }),
}).refine((data) => (data.fullNameEn && data.fullNameEn.trim().length >= 2) || (data.fullNameBn && data.fullNameBn.trim().length >= 2), {
  message: 'At least one name (English or Bangla) is required with minimum 2 characters',
  path: ['fullNameEn'],
});

const registerSchema = z.discriminatedUnion('role', [
  registerDoctorSchema,
  registerPatientSchema,
]);

export async function POST(request: Request) {
  try {
    // Rate limiting: max 5 registrations per 10 minutes per IP
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'auth_register', 5, 600);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many registrations. Please try again in 10 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const data = result.data;
    const passwordHash = await hashPassword(data.password);

    // Common identity unique check
    if ('email' in data && data.email) {
      const existingUser = await prisma.users.findUnique({
        where: { email: data.email },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: 'Email already registered' },
          { status: 409 }
        );
      }
    }

    if (data.phone) {
      const normalizedPhone = normalizePhone(data.phone);
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: 'Invalid Bangladeshi mobile number' },
          { status: 400 }
        );
      }
      const existingUser = await prisma.users.findUnique({
        where: { mobile: normalizedPhone },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: 'Phone number already registered' },
          { status: 409 }
        );
      }
      // Override data.phone with normalized version for storage
      (data as { phone?: string }).phone = normalizedPhone;
    }

    // Role-specific creation in Transaction
    if (data.role === 'doctor') {
      // Doctor Registration (Claim Flow)
      // Check if Admin has pre-created a placeholder profile for this BMDC number
      const existingProfile = await prisma.doctor_profiles.findFirst({
        where: { bmdc_reg_number: data.bmdcNumber },
        include: { users_doctor_profiles_user_idTousers: true },
      });

      if (!existingProfile) {
        return NextResponse.json(
          {
            error: 'Profile not found.',
            message: 'Your BMDC number has not been verified yet. Please contact support to request an account before registering.',
          },
          { status: 403 }
        );
      }

      // Check if user is already claimed (if they have a password and active role, etc.)
      if (existingProfile.users_doctor_profiles_user_idTousers.is_active && existingProfile.users_doctor_profiles_user_idTousers.password_hash) {
        return NextResponse.json(
          {
            error: 'Account already claimed.',
            message: 'This BMDC number has already been registered. Please login or contact support if you forgot your credentials.',
          },
          { status: 409 }
        );
      }

      // Claim Flow: Update placeholder user with real credentials
      const claimedUser = await prisma.$transaction(async (tx) => {
        // 1. Update the placeholder User with the new real phone and password
        const updatedUser = await tx.users.update({
          where: { id: existingProfile.user_id },
          data: {
            mobile: data.phone!, // We already normalized and checked uniqueness above
            email: data.email,
            password_hash: passwordHash,
            is_active: true,
          },
        });

        // 2. Mark profile as claimed and update details
        await tx.doctor_profiles.update({
          where: { id: existingProfile.id },
          data: { 
            specialty_id: data.specialtyId,
          },
        });

        // 3. Create the initial Chamber based on registration details
        await tx.chambers.create({
          data: {
            doctor_id: existingProfile.id,
            name: data.chamberName,
            address: data.chamberAddress,
            city: 'Dhaka', // Defaulting to Dhaka for now
            phone: data.phone!,
            consultation_fee: 1000,
            followup_fee: 500,
          },
        });

        // 4. Log the action
        await tx.audit_logs.create({
          data: {
            user_id: existingProfile.user_id,
            action: 'doctor_profile_claimed',
            entity: 'doctor_profiles',
            entity_id: existingProfile.id,
          },
        });

        return updatedUser;
      });

      return NextResponse.json(
        {
          message: 'Profile claimed and account created successfully',
          userId: claimedUser.id,
          role: 'doctor',
        },
        { status: 201 }
      );
    } else {
      // Patient registration logic
      // 1. Verify OTP first
      if ('otp' in data && data.otp) {
        const verifications = await prisma.sms_otp_logs.findMany({
          where: {
            mobile: data.phone,
            purpose: 'patient_registration',
            is_used: false,
            expires_at: { gt: new Date() },
          },
          orderBy: { created_at: 'desc' },
        });

        let isValid = false;
        let verificationId = '';
        for (const verification of verifications) {
          if (await verifyPassword(data.otp, verification.otp_code_hash)) {
            isValid = true;
            verificationId = verification.id;
            break;
          }
        }

        if (!isValid) {
          return NextResponse.json(
            { error: 'Invalid or expired OTP code. Please request a new code.' },
            { status: 400 }
          );
        }

        // Mark OTP as verified
        await prisma.sms_otp_logs.update({
          where: { id: verificationId },
          data: { is_used: true },
        });
      }

      const result = await prisma.$transaction(async (tx) => {
        const patientName = ('fullNameEn' in data && data.fullNameEn) ? data.fullNameEn.trim() : ('fullNameBn' in data && data.fullNameBn) ? data.fullNameBn.trim() : 'Patient';
        
        // 1. Create User
        const user = await tx.users.create({
          data: {
            mobile: data.phone!,
            email: ('email' in data && data.email) ? data.email : null,
            password_hash: passwordHash,
            full_name: patientName,
            role: 'patient',
            is_active: true,
          },
        });

        // 2. Create PatientProfile
        await tx.patient_profiles.create({
          data: {
            user_id: user.id,
            created_by_user_id: user.id,
            full_name: patientName,
            mobile: data.phone!,
            // Assuming gender might not be in registration explicitly, defaulting to other
            gender: 'other',
          },
        });

        return { userId: user.id };
      });

      return NextResponse.json({
        message: 'Patient registered successfully.',
        ...result,
      });
    }
  } catch (error) {
    console.error('Registration error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: 'Internal server error', message },
      { status: 500 }
    );
  }
}
