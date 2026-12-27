import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { generateToken, TokenPayload } from '@/lib/auth';

const JWT_SECRET = process.env.JWT_SECRET as string;

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    // Verify token structure
    let payload: any;
    try {
      payload = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Hash the token to look up database record
    const incomingHash = crypto.createHash('sha256').update(token).digest('hex');
    const storedToken = await prisma.refresh_tokens.findUnique({
      where: { token_hash: incomingHash },
    });

    if (!storedToken) {
      return NextResponse.json({ error: 'Session not recognized. Please login again.' }, { status: 401 });
    }

    // If token is already revoked, potential token reuse attempt: revoke whole family
    if (storedToken.is_revoked) {
      await prisma.refresh_tokens.updateMany({
        where: { family_id: storedToken.family_id },
        data: { is_revoked: true },
      });
      return NextResponse.json({ error: 'Session revoked. Please login again.' }, { status: 401 });
    }

    // Check expiration
    if (storedToken.expires_at < new Date()) {
      return NextResponse.json({ error: 'Session expired. Please login again.' }, { status: 401 });
    }

    // Fetch fresh roles and user status from DB to catch revocations/bans
    const freshUser = await prisma.users.findUnique({
      where: { id: payload.userId },
    });

    if (!freshUser) {
      return NextResponse.json({ error: 'User not found. Please login again.' }, { status: 401 });
    }

    if (!freshUser.is_active) {
      return NextResponse.json({ error: 'Account deactivated. Please contact support.' }, { status: 403 });
    }

    let doctorId: string | null = null;
    let patientProfileId: string | null = null;

    // Resolve trusted profile IDs from DB to prevent dropping identity on refresh
    if (freshUser.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findFirst({
        where: { user_id: freshUser.id },
        select: { id: true, verification_status: true },
      });
      if (!docProfile || docProfile.verification_status !== 'approved') {
        return NextResponse.json({ error: 'Doctor account is not active or pending approval' }, { status: 403 });
      }
      doctorId = docProfile.id;
    } else if (freshUser.role === 'assistant') {
      const asstPerm = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: freshUser.id },
        select: { doctor_id: true },
      });
      if (!asstPerm) {
        return NextResponse.json({ error: 'Assistant has no active doctor assignment' }, { status: 403 });
      }
      doctorId = asstPerm.doctor_id;
    } else if (freshUser.role === 'patient') {
      const patProfile = await prisma.patient_profiles.findFirst({
        where: { user_id: freshUser.id },
        select: { id: true },
      });
      if (!patProfile) {
        return NextResponse.json({ error: 'Patient profile not found' }, { status: 404 });
      }
      patientProfileId = patProfile.id;
    }

    const tokenPayload: TokenPayload = {
      userId: payload.userId,
      email: payload.email,
      phone: payload.phone,
      role: freshUser.role,
      tenantId: payload.tenantId,
      doctorId: doctorId || undefined,
      patientProfileId: patientProfileId || undefined,
      name: freshUser.full_name || payload.name,
    };

    // Preserve remaining session lifetime (e.g. 30 days for Remember Me)
    const now = Date.now();
    const storedExpiryMs = storedToken.expires_at.getTime();
    const remainingSeconds = Math.max(60, Math.floor((storedExpiryMs - now) / 1000));
    // At least 1 day, up to remaining Remember-Me lifetime
    const sessionDurationSeconds = Math.max(24 * 60 * 60, remainingSeconds);
    const tokenLifetimeStr = `${Math.ceil(sessionDurationSeconds / (24 * 60 * 60))}d`;

    const newToken = generateToken(tokenPayload, tokenLifetimeStr);
    const newHash = crypto.createHash('sha256').update(newToken).digest('hex');
    const newExpiresAt = new Date(now + sessionDurationSeconds * 1000);

    // Rotate token atomically
    await prisma.$transaction([
      prisma.refresh_tokens.update({
        where: { id: storedToken.id },
        data: { is_revoked: true },
      }),
      prisma.refresh_tokens.create({
        data: {
          user_id: freshUser.id,
          token_hash: newHash,
          family_id: storedToken.family_id,
          is_revoked: false,
          expires_at: newExpiresAt,
        },
      }),
    ]);

    const response = NextResponse.json({ success: true, message: 'Token refreshed' });

    response.cookies.set({
      name: 'token',
      value: newToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: sessionDurationSeconds,
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (error) {
    console.error('Token refresh error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
