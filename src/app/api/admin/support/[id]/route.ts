import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch specific support ticket detail and replies (Super Admin) ────
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const ticket = await prisma.support_tickets.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            email: true,
            mobile: true,
          },
        },
        replies: {
          orderBy: { created_at: 'asc' },
          include: {
            users: {
              select: {
                full_name: true,
              }
            }
          }
        }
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
        userEmail: ticket.users.email,
        userPhone: ticket.users.mobile,
        replies: ticket.replies.map(r => ({
          id: r.id,
          message: r.message,
          createdAt: r.created_at.toISOString(),
          userId: r.user_id,
          userDisplay: r.users.full_name,
          isAdminReply: r.is_admin_reply
        })),
      },
    });
  } catch (error) {
    console.error('Admin support ticket GET detail error:', error);
    if (error instanceof Error) {
      console.error(error.stack);
    }
    return NextResponse.json({ error: 'Internal server error', details: String(error) }, { status: 500 });
  }
}

// ─── PATCH: Update support ticket status (Super Admin) ─────────────────────
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    const validStatuses = ['open', 'replied', 'closed'];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status value' }, { status: 400 });
    }

    const updated = await prisma.support_tickets.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({
      message: 'Ticket status updated successfully',
      status: updated.status,
    });
  } catch (error) {
    console.error('Admin support ticket PATCH status error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
