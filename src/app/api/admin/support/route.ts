import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch all support tickets in the system (Super Admin) ────────────
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {};
    if (status !== 'all') {
      whereClause.status = status;
    }

    if (search) {
      whereClause.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        { users: { email: { contains: search, mode: 'insensitive' } } },
        { users: { mobile: { contains: search, mode: 'insensitive' } } },
        { users: { full_name: { contains: search, mode: 'insensitive' } } },
      ];
    }
    const [total, tickets] = await Promise.all([
      prisma.support_tickets.count({ where: whereClause }),
      prisma.support_tickets.findMany({
        where: whereClause,
        include: {
          users: {
            select: {
              email: true,
              mobile: true,
            },
          },
          _count: {
            select: { replies: true }
          }
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      })
    ]);

    return NextResponse.json({
      tickets: tickets.map((t) => ({
        id: t.id,
        type: t.type,
        status: t.status,
        subject: t.subject,
        message: t.message,
        createdAt: t.created_at.toISOString(),
        userEmail: t.users?.email,
        userPhone: t.users?.mobile,
        replyCount: t._count.replies,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Admin support tickets GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
