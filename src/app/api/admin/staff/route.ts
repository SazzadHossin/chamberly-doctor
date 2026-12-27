import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession, hashPassword } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (payload?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const staff = await prisma.users.findMany({
      where: { role: 'support_staff' },
      include: {
        staff_permissions_staff_user: true
      },
      orderBy: [
        { is_active: 'desc' },
        { created_at: 'desc' }
      ]
    });

    const formattedStaff = staff.map(s => ({
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      mobile: s.mobile,
      isActive: s.is_active,
      createdAt: s.created_at,
      permissions: s.staff_permissions_staff_user || {
        can_manage_doctors: false,
        can_manage_billing: false,
        can_view_tickets: false,
        can_view_medicines: false,
        can_view_diagnoses: false,
        can_view_investigations: false,
        can_view_complaints: false,
        can_view_patients: false
      }
    }));

    return NextResponse.json({ staff: formattedStaff });
  } catch (error) {
    console.error('List staff API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (payload?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { fullName, email, mobile, password, permissions } = await request.json();

    if (!fullName || !mobile || !password) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check if email or mobile exists
    const existing = await prisma.users.findFirst({
      where: {
        OR: [
          { mobile },
          ...(email ? [{ email }] : [])
        ]
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'User with this mobile or email already exists' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);

    const newStaff = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          full_name: fullName,
          email: email || null,
          mobile: mobile,
          password_hash: passwordHash,
          role: 'support_staff',
          is_active: true,
        }
      });

      await tx.staff_permissions.create({
        data: {
          staff_user_id: user.id,
          admin_user_id: payload.userId,
          can_manage_doctors: permissions?.can_manage_doctors || false,
          can_manage_billing: permissions?.can_manage_billing || false,
          can_view_tickets: permissions?.can_view_tickets || false,
          can_view_medicines: permissions?.can_view_medicines || false,
          can_view_diagnoses: permissions?.can_view_diagnoses || false,
          can_view_investigations: permissions?.can_view_investigations || false,
          can_view_complaints: permissions?.can_view_complaints || false,
          can_view_patients: permissions?.can_view_patients || false,
        }
      });

      return user;
    });

    return NextResponse.json({ success: true, staffId: newStaff.id });
  } catch (error) {
    console.error('Create staff error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (payload?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Staff ID is required' }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.staff_permissions.deleteMany({ where: { staff_user_id: id } });
      await tx.users.delete({ where: { id } });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete staff error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
