import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { verifyPassword } from '@/lib/auth';

const verifyOtpSchema = z.object({
  phone: z.string().min(10, 'Invalid phone number'),
  otp: z.string().length(6, 'OTP must be exactly 6 digits'),
});

export async function POST(request: Request) {
  try {
    // Rate limiting: max 10 attempts per minute per IP
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'auth_verify_otp', 10, 60);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many attempts. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = verifyOtpSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { phone, otp } = result.data;
    const { normalizePhone } = await import('@/lib/phone');
    const normalizedPhone = normalizePhone(phone);

    if (!normalizedPhone) {
      return NextResponse.json(
        { error: 'Invalid Bangladeshi mobile number' },
        { status: 400 }
      );
    }

    // Retrieve active OTP records (not used, not expired)
    const verifications = await prisma.sms_otp_logs.findMany({
      where: {
        mobile: normalizedPhone,
        is_used: false,
        expires_at: {
          gt: new Date(), // must be greater than current time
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
      return NextResponse.json(
        { error: 'Invalid or expired OTP' },
        { status: 400 }
      );
    }

    // Mark OTP as verified (used)
    await prisma.sms_otp_logs.update({
      where: { id: verificationId },
      data: { is_used: true },
    });

    return NextResponse.json({
      message: 'OTP verified successfully',
      phone: normalizedPhone,
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: 'Internal server error', message },
      { status: 500 }
    );
  }
}
