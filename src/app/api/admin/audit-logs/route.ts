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
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Superadmin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const offset = (page - 1) * limit;

    type RawLog = {
      id: string;
      user_id: string | null;
      action: string;
      entity: string;
      entity_id: string;
      ip_address: string | null;
      created_at: Date;
      actor_phone: string | null;
      actor_email: string | null;
    };

    const logs = await prisma.$queryRaw<RawLog[]>`
      SELECT
        al.id,
        al.user_id,
        al.action,
        al.entity,
        al.entity_id,
        al.ip_address,
        al.created_at,
        u.mobile  AS actor_phone,
        u.email   AS actor_email
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      ORDER BY al.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const countResult = await prisma.$queryRaw<[{ count: bigint }]>`SELECT COUNT(*)::bigint AS count FROM audit_logs`;
    const total = Number(countResult[0].count);

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        actorPhone: l.actor_phone || l.actor_email || l.user_id,
        action: l.action,
        entityType: l.entity,
        entityId: l.entity_id,
        timestamp: l.created_at,
        ip: l.ip_address,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Audit logs error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
