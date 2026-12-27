import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword, generateToken, TokenPayload } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import crypto from 'crypto';

const loginSchema = z.object({
  username: z.string().min(3, 'Username (Email or Phone) is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'auth_login', 10, 300);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again after 5 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = loginSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: 'Validation failed', details: result.error.issues }, { status: 400 });
    }

    const { password, rememberMe } = result.data;
    const username = result.data.username.trim();
    const cleanUsernameLower = username.toLowerCase();
    const normalizedPhone = normalizePhone(username);

    const orConditions: any[] = [
      { email: cleanUsernameLower },
      { mobile: username }
    ];
    if (normalizedPhone && normalizedPhone !== username) {
      orConditions.push({ mobile: normalizedPhone });
    }

    const user = await prisma.users.findFirst({
      where: { OR: orConditions },
      include: {
        doctor_profiles_doctor_profiles_user_idTousers: true,
        patient_profiles_patient_profiles_user_idTousers: true,
        assistant_permissions: true,
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'Invalid email/phone or password' }, { status: 401 });
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'Account is deactivated. Please contact support.' },
        { status: 403 }
      );
    }

    const isPasswordCorrect = await verifyPassword(password, user.password_hash);
    if (!isPasswordCorrect) {
      return NextResponse.json({ error: 'Invalid email/phone or password' }, { status: 401 });
    }

    const tenantId: string | null = null;
    let doctorId: string | null = null;
    let patientProfileId: string | null = null;
    let verificationStatus: string | null = null;
    const name: string | null = user.full_name;

    if (user.role === 'doctor') {
      const docProfile = user.doctor_profiles_doctor_profiles_user_idTousers;
      if (!docProfile) {
        return NextResponse.json(
          { error: 'Doctor profile not found. Please contact support.' },
          { status: 404 }
        );
      }
      // doctorId strictly refers to doctor_profiles.id
      doctorId = docProfile.id;
      verificationStatus = docProfile.verification_status;

      if (verificationStatus !== 'approved') {
        return NextResponse.json(
          { error: 'Your account is pending admin approval or has been suspended.' },
          { status: 403 }
        );
      }
    } else if (user.role === 'assistant' && user.assistant_permissions.length > 0) {
      // doctorId strictly refers to the assigned doctor_profiles.id
      doctorId = user.assistant_permissions[0].doctor_id;
    } else if (user.role === 'patient') {
      const patProfiles = user.patient_profiles_patient_profiles_user_idTousers;
      if (patProfiles && patProfiles.length > 0) {
        patientProfileId = patProfiles[0].id;
      } else {
        // Ensure PatientProfile exists for this registered patient
        const newPatProfile = await prisma.patient_profiles.create({
          data: {
            user_id: user.id,
            full_name: user.full_name,
            mobile: user.mobile,
            gender: 'other',
            created_by_user_id: user.id,
          },
        });
        patientProfileId = newPatProfile.id;
      }
    }

    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      phone: user.mobile,
      role: user.role,
      tenantId,
      doctorId: doctorId || undefined,
      patientProfileId: patientProfileId || undefined,
      name,
    };

    // If rememberMe is true, expire in 30 days, else 1 day
    const tokenAgeDays = rememberMe ? 30 : 1;
    const maxAgeSeconds = tokenAgeDays * 24 * 60 * 60;
    const token = generateToken(tokenPayload, `${tokenAgeDays}d`);

    // Track active session in refresh_tokens table for rotation and revocation
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + maxAgeSeconds * 1000);

    await prisma.refresh_tokens.create({
      data: {
        user_id: user.id,
        token_hash: tokenHash,
        family_id: crypto.randomUUID(),
        is_revoked: false,
        expires_at: expiresAt,
      },
    }).catch((err) => {
      console.error('Failed to persist refresh token:', err);
    });

    const response = NextResponse.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        phone: user.mobile,
        role: user.role,
        doctorId,
        patientProfileId,
        verificationStatus,
        name,
      },
    });

    response.cookies.set({
      name: 'token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: maxAgeSeconds,
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (error) {
    console.error('[Login Error]:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Internal server error', message }, { status: 500 });
  }
}
