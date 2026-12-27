import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ session: null });
    }

    const payload = await verifyUserSession(token);
    if (!payload) {
      const response = NextResponse.json({ session: null }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    // For doctors, fetch live verification_status and full_name_bn from DB
    let liveVerificationStatus = (payload as any).verificationStatus;
    const nameEn = payload.name;
    let nameBn = payload.name;

    if (payload.role === 'doctor' && payload.userId) {
      const dp = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { verification_status: true, deleted_at: true, full_name_bn: true }
      });
      if (dp) {
        liveVerificationStatus = dp.deleted_at ? 'deleted' : dp.verification_status;
        if (dp.full_name_bn) {
          nameBn = dp.full_name_bn;
        }
      }
    }

    return NextResponse.json({ 
      session: { 
        ...payload, 
        verificationStatus: liveVerificationStatus,
        nameEn,
        nameBn: nameBn || nameEn,
      } 
    });
  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json({ session: null });
  }
}