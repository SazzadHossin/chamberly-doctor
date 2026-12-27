import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { normalizePhone } from '@/lib/phone';
import { hashPassword, verifyPassword } from '@/lib/auth';

const claimSchema = z.object({
  bmdcNumber: z.string().min(2, 'BMDC number is required'),
  phone: z.string().min(7, 'Phone is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  termsAccepted: z.boolean().refine((val) => val === true, {
    message: 'You must accept the terms and conditions',
  }),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = claimSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 },
      );
    }

    const { bmdcNumber, phone, otp, password } = result.data;

    // 1. Normalize phone
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return NextResponse.json({ error: 'Invalid phone number format' }, { status: 400 });
    }

    // 2. Verify OTP against database
    const verifications = await prisma.sms_otp_logs.findMany({
      where: {
        mobile: normalizedPhone,
        is_used: false,
        expires_at: {
          gt: new Date(),
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    let isValid = false;
    let verificationId = '';

    for (const verification of verifications) {
      if (await verifyPassword(otp, verification.otp_code_hash)) {
        isValid = true;
        verificationId = verification.id;
        break;
      }
    }

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 400 });
    }

    // 3. Find unclaimed DoctorProfile
    const unclaimedProfile = await prisma.doctor_profiles.findFirst({
      where: { bmdc_reg_number: bmdcNumber },
      include: {
        users_doctor_profiles_user_idTousers: true,
      },
    });
    
    if (!unclaimedProfile) {
      return NextResponse.json(
        { error: 'No unclaimed profile found for this BMDC number' },
        { status: 404 },
      );
    }

    // Guard: Prevent hijacking already claimed, approved, or active doctor profiles
    const existingDoctorUser = unclaimedProfile.users_doctor_profiles_user_idTousers;
    if (
      unclaimedProfile.verification_status === 'approved' ||
      (existingDoctorUser && (existingDoctorUser.is_active || (existingDoctorUser.password_hash && existingDoctorUser.password_hash.length > 0)))
    ) {
      return NextResponse.json(
        { 
          error: 'This doctor profile has already been claimed and activated. If you have lost access to your account, please use the password reset or account recovery flow.' 
        },
        { status: 400 },
      );
    }

    // 4. Check if normalized phone belongs to a DIFFERENT user
    const existingPhoneUser = await prisma.users.findUnique({
      where: { mobile: normalizedPhone },
    });
    if (existingPhoneUser && existingPhoneUser.id !== unclaimedProfile.user_id) {
      return NextResponse.json(
        { error: 'This phone number is already registered to another account' },
        { status: 409 },
      );
    }

    // 5. Hash the new password
    const passwordHash = await hashPassword(password);

    // 6. Transaction: mark OTP used, update credentials, set pending superadmin review
    await prisma.$transaction(async (tx) => {
      await tx.sms_otp_logs.update({
        where: { id: verificationId },
        data: { is_used: true },
      });

      // Enable trigger bypass settings within this transaction
      await tx.$executeRaw`
        SELECT 
          set_config('app.allow_password_change', 'true', true),
          set_config('app.allow_mobile_change', 'true', true),
          set_config('app.current_user_role', 'admin', true)
      `;

      await tx.users.update({
        where: { id: unclaimedProfile.user_id },
        data: {
          mobile: normalizedPhone,
          password_hash: passwordHash,
          role: 'doctor',
          is_active: false, // Inactive until manual Superadmin verification
        },
      });

      await tx.doctor_profiles.update({
        where: { user_id: unclaimedProfile.user_id },
        data: {
          verification_status: 'pending',
          verified_at: null,
        },
      });
    });

    // 7. Do NOT issue active session JWT - require manual Superadmin verification (Confirmed Decision 1)
    return NextResponse.json({
      success: true,
      message: 'Doctor profile claim request submitted successfully. Your account is pending manual review by an administrator before activation.',
      doctorCode: unclaimedProfile.bmdc_reg_number,
    });
  } catch (error) {
    console.error('Claim API error:', error);
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Internal server error', message: msg }, { status: 500 });
  }
}