import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── POST: Post a reply from doctor on an open ticket ─────────────────────────
export async function POST(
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
    const { message } = await request.json();

    if (!message || !message.trim()) {
      return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 });
    }

    const ticket = await prisma.support_tickets.findFirst({
      where: {
        id,
        user_id: payload.userId,
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    const reply = await prisma.support_ticket_replies.create({
      data: {
        ticket_id: id,
        user_id: payload.userId,
        message: message.trim(),
        is_admin_reply: false,
      },
    });

    // Re-open ticket if it was closed or replied
    if (ticket.status === 'closed' || ticket.status === 'replied' || ticket.status === 'resolved') {
      await prisma.support_tickets.update({
        where: { id },
        data: { status: 'open', updated_at: new Date() },
      });
    } else {
      await prisma.support_tickets.update({
        where: { id },
        data: { updated_at: new Date() },
      });
    }

    return NextResponse.json({
      message: 'Reply posted successfully',
      replyId: reply.id,
      reply: {
        id: reply.id,
        message: reply.message,
        createdAt: reply.created_at.toISOString(),
        userId: reply.user_id,
        userDisplay: payload.name || 'You',
        isAdminReply: false,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Support reply POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

