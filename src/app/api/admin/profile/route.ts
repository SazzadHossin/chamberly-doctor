import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { logAudit } from '@/lib/auditLogger';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden. Admin privileges required.' }, { status: 403 });
    }

    const user = await prisma.users.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        full_name: true,
        email: true,
        mobile: true,
        role: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Admin account not found.' }, { status: 404 });
    }

    // Additional metadata for admin dashboard
    const [totalDoctors, totalPatients, totalChambers] = await Promise.all([
      prisma.doctor_profiles.count({ where: { deleted_at: null } }).catch(() => 0),
      prisma.patient_profiles.count().catch(() => 0),
      prisma.chambers.count().catch(() => 0),
    ]);

    return NextResponse.json({
      profile: user,
      meta: {
        totalDoctors,
        totalPatients,
        totalChambers,
      },
    });
  } catch (error) {
    console.error('[GET /api/admin/profile error]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden. Admin privileges required.' }, { status: 403 });
    }

    const body = await request.json();
    const { full_name, email, mobile } = body;

    const dataToUpdate: { full_name?: string; email?: string; mobile?: string } = {};

    if (full_name !== undefined) {
      if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
        return NextResponse.json({ error: 'Full name must be at least 2 characters.' }, { status: 400 });
      }
      dataToUpdate.full_name = full_name.trim();
    }

    if (email !== undefined) {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
      }

      // Check if email already used by another user
      const existing = await prisma.users.findFirst({
        where: {
          email: { equals: cleanEmail, mode: 'insensitive' },
          id: { not: payload.userId },
        },
      });
      if (existing) {
        return NextResponse.json({ error: 'Email address is already in use by another account.' }, { status: 409 });
      }
      dataToUpdate.email = cleanEmail;
    }

    if (mobile !== undefined) {
      const cleanMobile = mobile.trim();
      const normalized = normalizePhone(cleanMobile) || cleanMobile;

      const existingPhone = await prisma.users.findFirst({
        where: {
          mobile: { in: [cleanMobile, normalized] },
          id: { not: payload.userId },
        },
      });
      if (existingPhone) {
        return NextResponse.json({ error: 'Phone number is already registered to another account.' }, { status: 409 });
      }
      dataToUpdate.mobile = cleanMobile;
    }

    const updatedUser = await prisma.users.update({
      where: { id: payload.userId },
      data: dataToUpdate,
      select: {
        id: true,
        full_name: true,
        email: true,
        mobile: true,
        role: true,
        is_active: true,
        updated_at: true,
      },
    });

    await logAudit('PROFILE_UPDATE', 'users', payload.userId, {
      updatedFields: Object.keys(dataToUpdate),
    });

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      profile: updatedUser,
    });
  } catch (error) {
    console.error('[PATCH /api/admin/profile error]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
