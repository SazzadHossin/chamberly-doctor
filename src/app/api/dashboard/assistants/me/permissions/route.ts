import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { getPrismaWithRls } from '@/lib/prisma-rls';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'assistant') {
      // Non-assistants (doctors, admins) have full access by default
      return NextResponse.json({ permissions: null });
    }

    const { searchParams } = new URL(request.url);
    const doctorId = searchParams.get('doctorId');

    const whereClause: any = { assistant_user_id: payload.userId };
    if (doctorId) {
      whereClause.doctor_id = doctorId;
    }

    const rlsPrisma = getPrismaWithRls(payload);
    const permissions = await rlsPrisma.assistant_permissions.findMany({
      where: whereClause,
    });

    if (permissions.length === 0) {
      return NextResponse.json({ 
        permissions: {
          can_manage_queue: false,
          can_manage_appointments: false,
          can_collect_billing: false,
          can_view_reports: false,
          can_edit_chamber: false,
          can_manage_support: false,
        }
      });
    }

    const unifiedPerms = permissions.reduce((acc, curr) => ({
      can_manage_queue: acc.can_manage_queue || curr.can_manage_queue,
      can_manage_appointments: acc.can_manage_appointments || curr.can_manage_appointments,
      can_collect_billing: acc.can_collect_billing || curr.can_collect_billing,
      can_view_reports: acc.can_view_reports || curr.can_view_reports,
      can_edit_chamber: acc.can_edit_chamber || curr.can_edit_chamber,
      can_manage_support: acc.can_manage_support || curr.can_manage_support,
    }), {
      can_manage_queue: false,
      can_manage_appointments: false,
      can_collect_billing: false,
      can_view_reports: false,
      can_edit_chamber: false,
      can_manage_support: false,
    });

    return NextResponse.json({ 
      permissions: {
        ...unifiedPerms,
        allowed_chambers: permissions.map((p) => p.chamber_id),
      }
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
