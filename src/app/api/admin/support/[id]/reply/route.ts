import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function POST(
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
    const { message } = await request.json();

    if (!message || message.trim() === '') {
      return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 });
    }

    const ticket = await prisma.support_tickets.findUnique({
      where: { id }
    });

    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    const reply = await prisma.support_ticket_replies.create({
      data: {
        ticket_id: id,
        user_id: payload.userId, // Admin's user ID
        message,
        is_admin_reply: true,
      }
    });

    // Optionally change the status to 'replied' if it was 'open'
    if (ticket.status === 'open') {
      await prisma.support_tickets.update({
        where: { id },
        data: { status: 'replied' }
      });
    }

    return NextResponse.json({
      success: true,
      reply
    });
  } catch (error) {
    console.error('Admin support ticket POST reply error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
