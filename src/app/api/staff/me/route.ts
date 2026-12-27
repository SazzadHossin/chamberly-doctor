import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (payload?.role !== 'support_staff') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const staffPerms = await prisma.staff_permissions.findFirst({
      where: { staff_user_id: payload.userId }
    });

    if (!staffPerms) {
      return NextResponse.json({
        permissions: {
          can_manage_doctors: false,
          can_manage_billing: false,
          can_view_tickets: false,
          can_view_medicines: false,
          can_view_diagnoses: false,
          can_view_investigations: false,
          can_view_complaints: false,
          can_view_patients: false
        }
      });
    }

    return NextResponse.json({
      permissions: {
        can_manage_doctors: staffPerms.can_manage_doctors,
        can_manage_billing: staffPerms.can_manage_billing,
        can_view_tickets: staffPerms.can_view_tickets,
        can_view_medicines: staffPerms.can_view_medicines,
        can_view_diagnoses: staffPerms.can_view_diagnoses,
        can_view_investigations: staffPerms.can_view_investigations,
        can_view_complaints: staffPerms.can_view_complaints,
        can_view_patients: staffPerms.can_view_patients,
      }
    });
  } catch (error) {
    console.error('Fetch staff me API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
