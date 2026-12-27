import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch support ticket details and replies for logged-in user ───────
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;

    const ticket = await prisma.support_tickets.findFirst({
      where: {
        id,
        user_id: payload.userId,
      },
      include: {
        replies: {
          orderBy: { created_at: 'asc' },
          include: {
            users: {
              select: {
                full_name: true,
              },
            },
          },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    return NextResponse.json({
      ticket: {
        id: ticket.id,
        type: ticket.type,
        status: ticket.status,
        subject: ticket.subject,
        message: ticket.message,
        createdAt: ticket.created_at.toISOString(),
        replyCount: ticket.replies.length,
        replies: ticket.replies.map((r) => ({
          id: r.id,
          message: r.message,
          createdAt: r.created_at.toISOString(),
          userId: r.user_id,
          userDisplay: r.users?.full_name || (r.is_admin_reply ? 'Admin Support' : 'You'),
          isAdminReply: r.is_admin_reply,
        })),
      },
    });
  } catch (error) {
    console.error('Support ticket detail GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

