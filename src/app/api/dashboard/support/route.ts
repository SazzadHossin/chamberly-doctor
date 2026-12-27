import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch all support tickets for logged-in user ──────────────────────
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { can_manage_support: true },
      });
      if (!assistant || !assistant.can_manage_support) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to access support tickets' }, { status: 403 });
      }
    }

    const tickets = await prisma.support_tickets.findMany({
      where: { user_id: payload.userId },
      include: {
        _count: {
          select: { replies: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({
      tickets: tickets.map((t) => ({
        id: t.id,
        type: t.type,
        status: t.status,
        subject: t.subject,
        message: t.message,
        createdAt: t.created_at.toISOString(),
        replyCount: t._count.replies,
      })),
    });
  } catch (error) {
    console.error('Support ticket GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── POST: Create a new support ticket for logged-in user ───────────────────
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { can_manage_support: true },
      });
      if (!assistant || !assistant.can_manage_support) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to create support tickets' }, { status: 403 });
      }
    }

    const body = await request.json();
    const { type, subject, message } = body;

    if (!subject || !subject.trim() || !message || !message.trim()) {
      return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
    }

    const validTypes = ['general', 'subscription_upgrade', 'payment_issue', 'bug_report', 'billing', 'feature'];
    const ticketType = validTypes.includes(type) ? type : 'general';

    const ticket = await prisma.support_tickets.create({
      data: {
        user_id: payload.userId,
        type: ticketType,
        subject: subject.trim(),
        message: message.trim(),
        status: 'open',
      },
    });

    // Create audit log entry for admin notification tracking
    try {
      await prisma.audit_logs.create({
        data: {
          user_id: payload.userId,
          action: 'SUPPORT_TICKET_CREATED',
          entity: 'support_ticket',
          entity_id: ticket.id,
          payload: {
            doctor_name: payload.name || 'Doctor',
            type: ticketType,
            subject: ticket.subject,
          },
        },
      });
    } catch {
      // Audit log fail is non-critical
    }

    return NextResponse.json({
      message: 'Support ticket created successfully',
      ticketId: ticket.id,
      ticket: {
        id: ticket.id,
        type: ticket.type,
        status: ticket.status,
        subject: ticket.subject,
        message: ticket.message,
        createdAt: ticket.created_at.toISOString(),
        replyCount: 0,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Support ticket POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

