import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;

    if (token) {
      const incomingHash = crypto.createHash('sha256').update(token).digest('hex');
      const storedToken = await prisma.refresh_tokens.findUnique({
        where: { token_hash: incomingHash },
      });

      if (storedToken) {
        // Invalidate active refresh tokens in this session family
        await prisma.refresh_tokens.updateMany({
          where: { family_id: storedToken.family_id, is_revoked: false },
          data: { is_revoked: true },
        }).catch(() => {});
      } else {
        const payload = verifyToken(token);
        if (payload?.userId) {
          await prisma.refresh_tokens.updateMany({
            where: { user_id: payload.userId, is_revoked: false },
            data: { is_revoked: true },
          }).catch(() => {});
        }
      }
    }
  } catch {
    // Non-blocking catch to ensure cookie is always cleared
  }

  const response = NextResponse.json({
    message: 'Logged out successfully',
  });

  // Clear cookie by setting maxAge to 0
  response.cookies.set({
    name: 'token',
    value: '',
    httpOnly: true,
    maxAge: 0,
    expires: new Date(0),
    path: '/',
  });

  return response;
}

export async function GET() {
  return POST();
}

