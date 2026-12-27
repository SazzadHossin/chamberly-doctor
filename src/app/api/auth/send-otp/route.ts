import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { sendSms } from '@/lib/sms';
import { normalizePhone } from '@/lib/phone';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { hashPassword } from '@/lib/auth';

const sendOtpSchema = z.object({
  phone: z.string().min(7, 'Invalid phone number'),
  purpose: z.string().default('patient_registration'),
});

// Rate limit: max 5 OTP requests per phone per hour
const OTP_RATE_LIMIT = 5;
const OTP_RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export async function POST(request: Request) {
  try {
    // 1. IP-based rate limit: max 5 OTP requests per 5 minutes per IP
    const ip = getClientIp(request);
    const isIpLimited = await isRateLimited(ip, 'auth_send_otp', 5, 300);
    if (isIpLimited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again after 5 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = sendOtpSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    // Normalize phone to E.164 format to prevent duplicate accounts
    const normalizedPhone = normalizePhone(result.data.phone);
    if (!normalizedPhone) {
      return NextResponse.json({ error: 'Invalid phone number format' }, { status: 400 });
    }

    // ─── Rate Limiting: max 5 OTPs per phone per hour ─────────────────────
    const windowStart = new Date(Date.now() - OTP_RATE_WINDOW_MS);
    const recentCount = await prisma.sms_otp_logs.count({
      where: {
        mobile: normalizedPhone,
        created_at: { gte: windowStart },
      },
    });

    if (recentCount >= OTP_RATE_LIMIT) {
      return NextResponse.json(
        {
          error: 'Too many OTP requests. Please wait before requesting a new code.',
          retryAfter: '1 hour',
        },
        { status: 429 }
      );
    }

    // Generate a random 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 5); // Expires in 5 minutes

    const otpHash = await hashPassword(otp);

    // Prune expired or verified OTP records globally
    try {
      await prisma.sms_otp_logs.deleteMany({
        where: {
          OR: [
            { expires_at: { lt: new Date() } },
            { is_used: true },
          ],
        },
      });
    } catch (err) {
      console.error('Failed to prune old OTP verifications:', err);
    }

    // Persist OTP in database (using normalized phone)
    await prisma.sms_otp_logs.create({
      data: {
        mobile: normalizedPhone,
        otp_code_hash: otpHash,
        purpose: result.data.purpose,
        expires_at: expiresAt,
        is_used: false,
      },
    });

    // Send the SMS
    const message = `Your Chamberly Doctor OTP verification code is: ${otp}. Valid for 5 minutes. Do not share this code.`;
    // We removed SmsMessageType.OTP to adapt to the general lib/sms behavior if it changed.
    const smsResult = await sendSms(normalizedPhone, message, 'OTP' as any, null);

    if (!smsResult.success) {
      return NextResponse.json(
        { error: 'Failed to send OTP SMS', details: smsResult.error },
        { status: 502 }
      );
    }

    return NextResponse.json({
      message: 'OTP sent successfully',
      phone: normalizedPhone, // Return normalized phone so client can use it consistently
      expiresAt,
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: 'Internal server error', message },
      { status: 500 }
    );
  }
}
