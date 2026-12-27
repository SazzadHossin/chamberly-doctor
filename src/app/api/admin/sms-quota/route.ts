import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { verifyUserSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const search = searchParams.get('search') || '';
    const limit = 20;

    const where: Prisma.doctor_profilesWhereInput = {
      deleted_at: null,
      verification_status: 'approved',
      subscriptions: {
        isNot: null,
      },
      users_doctor_profiles_user_idTousers: {
        role: 'doctor',
        is_active: true,
      },
    };

    if (search) {
      where.OR = [
        { users_doctor_profiles_user_idTousers: { full_name: { contains: search, mode: 'insensitive' } } },
        { users_doctor_profiles_user_idTousers: { mobile: { contains: search } } },
        { bmdc_reg_number: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.doctor_profiles.count({ where });
    const totalPages = Math.ceil(total / limit) || 1;

    const profiles = await prisma.doctor_profiles.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        users_doctor_profiles_user_idTousers: {
          select: { full_name: true, mobile: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const tenants = profiles.map((p) => ({
      tenantId: p.id,
      doctorNameEn: p.users_doctor_profiles_user_idTousers?.full_name || 'Unknown',
      doctorNameBn: p.users_doctor_profiles_user_idTousers?.full_name || 'Unknown',
      bmdcNumber: p.bmdc_reg_number,
      phone: p.users_doctor_profiles_user_idTousers?.mobile,
      smsBalance: p.sms_balance,
    }));

    return NextResponse.json({
      tenants,
      pagination: {
        page,
        totalPages,
      },
    });
  } catch (error) {
    console.error('[GET /api/admin/sms-quota] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch quotas' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { tenantId, action, amount } = body;

    if (!tenantId || typeof amount !== 'number' || amount < 0) {
      return NextResponse.json({ error: 'Invalid input parameters' }, { status: 400 });
    }

    if (!['add', 'deduct', 'set'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action type' }, { status: 400 });
    }

    const doctor = await prisma.doctor_profiles.findUnique({
      where: { id: tenantId }
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    let newBalance = doctor.sms_balance;

    if (action === 'add') {
      newBalance += amount;
    } else if (action === 'deduct') {
      newBalance = Math.max(0, newBalance - amount);
    } else if (action === 'set') {
      newBalance = amount;
    }

    const updated = await prisma.doctor_profiles.update({
      where: { id: tenantId },
      data: { sms_balance: newBalance },
    });

    return NextResponse.json({ newBalance: updated.sms_balance });
  } catch (error) {
    console.error('[PATCH /api/admin/sms-quota] Error:', error);
    return NextResponse.json({ error: 'Failed to update SMS quota' }, { status: 500 });
  }
}
