import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { sendSms } from '@/lib/sms';
import { normalizePhone } from '@/lib/phone';
import { sendEmail } from '@/lib/email';
import { generateToken, verifyToken } from '@/lib/auth';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

function getPhoneVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  const variants = new Set<string>();
  variants.add(phone.trim());
  if (digits) {
    variants.add(digits);
    if (digits.startsWith('880')) {
      variants.add('+' + digits);
      variants.add('0' + digits.slice(3));
    } else if (digits.startsWith('0')) {
      variants.add('+88' + digits);
      variants.add('88' + digits);
      variants.add(digits);
    } else if (digits.length === 10 && digits.startsWith('1')) {
      variants.add('+880' + digits);
      variants.add('0' + digits);
      variants.add('880' + digits);
    }
  }
  return Array.from(variants);
}

const initiateSchema = z.object({
  action: z.literal('initiate'),
  identity: z.string().min(3, 'Identity is too short'),
});

const completeSmsSchema = z.object({
  action: z.literal('complete'),
  method: z.literal('sms'),
  phone: z.string().min(10, 'Invalid phone number'),
  otp: z.string().length(6, 'OTP must be exactly 6 digits'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

const completeEmailSchema = z.object({
  action: z.literal('complete'),
  method: z.literal('email'),
  email: z.string().email('Invalid email address'),
  token: z.string().min(3, 'Invalid token'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

const forgotPasswordSchema = z.discriminatedUnion('action', [
  initiateSchema,
  z.object({
    action: z.literal('complete'),
    method: z.enum(['sms', 'email']),
  }).passthrough(),
]);

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isIpLimited = await isRateLimited(ip, 'auth_forgot_password', 10, 300);
    if (isIpLimited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again after 5 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = forgotPasswordSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const data = result.data;

    // ─── ACTION 1: INITIATE ──────────────────────────────────────────
    if (data.action === 'initiate') {
      const identity = data.identity.trim();
      const isEmail = identity.includes('@');

      let user = null;

      if (isEmail) {
        user = await prisma.users.findFirst({
          where: { email: { equals: identity, mode: 'insensitive' } },
        });
      } else {
        const variants = getPhoneVariants(identity);
        user = await prisma.users.findFirst({
          where: { mobile: { in: variants } },
        });
      }

      if (!user) {
        return NextResponse.json({ error: 'No account found with this email or phone number.' }, { status: 404 });
      }

      // Users with registered email can reset via Email link
      if (isEmail && user.email) {
        const resetToken = generateToken({ userId: user.id, email: user.email, role: user.role, tenantId: null, phone: null }, '15m');
        
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const resetLink = `${appUrl}/forgot-password?token=${resetToken}&email=${encodeURIComponent(user.email)}`;
        
        let emailSent = false;
        try {
          emailSent = await sendEmail({
            to: user.email,
            subject: 'Reset your Chamberly Doctor password',
            text: `You requested a password reset. Click this link to reset your password: ${resetLink} (Valid for 15 minutes)`,
            html: `<p>You requested a password reset.</p><p><a href="${resetLink}">Click here to reset your password</a></p><p>This link is valid for 15 minutes.</p>`,
          });
        } catch (err) {
          console.error('[Forgot Password] Email send error:', err);
        }

        const isDev = process.env.NODE_ENV !== 'production';

        if (!emailSent) {
          console.log(`\n=======================================================\n[DEV/FALLBACK] PASSWORD RESET LINK FOR ${user.email}:\n${resetLink}\n=======================================================\n`);
          if (!isDev) {
            return NextResponse.json({ error: 'Failed to send password reset email. Please try again.' }, { status: 500 });
          }
        }
        
        const parts = user.email.split('@');
        const maskedEmail = parts[0].slice(0, 2) + '***@' + parts[1];

        return NextResponse.json({
          success: true,
          method: 'email',
          email: user.email,
          maskedEmail,
          devResetUrl: isDev ? resetLink : undefined,
          message: 'Password reset link sent to your registered email.',
        });
      }

      // Default: Reset via SMS OTP
      const userPhone = user.mobile;
      if (!userPhone) {
        return NextResponse.json({ error: 'No phone number registered for this account.' }, { status: 400 });
      }

      const variants = getPhoneVariants(userPhone);
      const normalized = normalizePhone(userPhone) || userPhone;

      const OTP_RATE_LIMIT = 10;
      const OTP_RATE_WINDOW_MS = 60 * 60 * 1000;
      const windowStart = new Date(Date.now() - OTP_RATE_WINDOW_MS);
      const recentCount = await prisma.sms_otp_logs.count({
        where: {
          mobile: { in: variants },
          created_at: { gte: windowStart },
        },
      });

      if (recentCount >= OTP_RATE_LIMIT) {
        return NextResponse.json(
          { error: 'Too many OTP requests. Please wait before requesting a new code.' },
          { status: 429 }
        );
      }

      // Generate a 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 5);

      const otpHash = await hashPassword(otp);

      // Save OTP record
      await prisma.sms_otp_logs.create({
        data: {
          mobile: normalized,
          otp_code_hash: otpHash,
          purpose: 'password_reset',
          expires_at: expiresAt,
          is_used: false,
        },
      });

      // Send SMS via BulkSMSBD
      const message = `Your Chamberly Doctor password reset code is: ${otp}. Valid for 5 minutes.`;
      console.log(`\n=======================================================\n[DEV/SMS] OTP FOR ${normalized} (${user.email || user.mobile}): ${otp}\n=======================================================\n`);
      const smsResult = await sendSms(normalized, message, 'OTP' as any, null);

      if (!smsResult.success) {
        return NextResponse.json({ error: 'Failed to send OTP SMS' }, { status: 502 });
      }

      const maskedPhone = normalized.slice(0, 6) + '*****' + normalized.slice(-2);
      const isDev = process.env.NODE_ENV !== 'production';

      return NextResponse.json({
        success: true,
        method: 'sms',
        phone: userPhone,
        maskedPhone,
        devOtp: isDev ? otp : undefined,
        message: 'A 6-digit OTP code has been sent to your registered phone number.',
      });
    }

    // ─── ACTION 2: COMPLETE ──────────────────────────────────────────
    if (data.action === 'complete') {
      const method = data.method;

      if (method === 'sms') {
        const smsParsed = completeSmsSchema.safeParse(body);
        if (!smsParsed.success) {
          return NextResponse.json({ error: 'Invalid parameters', details: smsParsed.error.format() }, { status: 400 });
        }
        const { phone, otp, newPassword } = smsParsed.data;
        const phoneVariants = getPhoneVariants(phone);

        // Verify OTP code across phone variants
        const verifications = await prisma.sms_otp_logs.findMany({
          where: {
            mobile: { in: phoneVariants },
            is_used: false,
            purpose: 'password_reset',
            expires_at: { gt: new Date() },
          },
          orderBy: { created_at: 'desc' },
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
          return NextResponse.json({ error: 'Invalid or expired verification code.' }, { status: 400 });
        }

        // Update OTP verification status
        await prisma.sms_otp_logs.update({
          where: { id: verificationId },
          data: { is_used: true },
        });

        // Find user & update password across phone variants
        const user = await prisma.users.findFirst({
          where: { mobile: { in: phoneVariants } },
        });
        if (!user) {
          return NextResponse.json({ error: 'User account not found' }, { status: 404 });
        }

        const passwordHash = await hashPassword(newPassword);
        await prisma.$transaction(async (tx) => {
          try {
            await tx.$executeRaw`SELECT set_config('app.allow_password_change', 'true', true)`;
          } catch {
            // ignore if setting doesn't exist
          }
          await tx.users.update({
            where: { id: user.id },
            data: { password_hash: passwordHash },
          });
        });

        return NextResponse.json({ success: true, message: 'Password updated successfully!' });
      } else {
        // Method: email
        const emailParsed = completeEmailSchema.safeParse(body);
        if (!emailParsed.success) {
          return NextResponse.json({ error: 'Invalid parameters', details: emailParsed.error.format() }, { status: 400 });
        }
        const { email, token, newPassword } = emailParsed.data;

        // Verify token via JWT
        const payload = verifyToken(token);
        if (!payload || payload.email?.toLowerCase() !== email.toLowerCase()) {
          return NextResponse.json({ error: 'Invalid or expired email reset token.' }, { status: 400 });
        }

        const user = await prisma.users.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
        });
        if (!user) {
          return NextResponse.json({ error: 'User account not found' }, { status: 404 });
        }

        const passwordHash = await hashPassword(newPassword);
        await prisma.$transaction(async (tx) => {
          try {
            await tx.$executeRaw`SELECT set_config('app.allow_password_change', 'true', true)`;
          } catch {
            // ignore if setting doesn't exist
          }
          await tx.users.update({
            where: { id: user.id },
            data: { password_hash: passwordHash },
          });
        });

        return NextResponse.json({ success: true, message: 'Password updated successfully!' });
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
