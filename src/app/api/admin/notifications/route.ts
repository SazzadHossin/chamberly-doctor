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
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');

    // Fetch pending doctors
    const pendingDoctors = await prisma.doctor_profiles.findMany({
      where: {
        verification_status: 'pending',
        deleted_at: null,
        users_doctor_profiles_user_idTousers: { is_active: true }
      },
      include: {
        users_doctor_profiles_user_idTousers: { select: { full_name: true } }
      },
      orderBy: { created_at: 'desc' },
      take: limit
    });

    // Fetch open support tickets
    const openTickets = await prisma.support_tickets.findMany({
      where: { status: 'open' },
      include: {
        users: { select: { full_name: true } }
      },
      orderBy: { created_at: 'desc' },
      take: limit
    });

    const notifications: any[] = [];

    pendingDoctors.forEach(doc => {
      notifications.push({
        id: `doc_${doc.id}`,
        type: 'doctor_pending',
        title: 'Pending Doctor Approval',
        message: `${doc.users_doctor_profiles_user_idTousers?.full_name || 'A doctor'} is waiting for approval.`,
        timestamp: doc.created_at,
        link: '/admin?status=pending'
      });
    });

    openTickets.forEach(ticket => {
      notifications.push({
        id: `ticket_${ticket.id}`,
        type: 'support_ticket',
        title: 'New Support Ticket',
        message: `${ticket.users?.full_name || 'User'} opened a ticket: ${ticket.subject}`,
        timestamp: ticket.created_at,
        link: '/admin/support'
      });
    });

    // Sort by timestamp descending
    notifications.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return NextResponse.json({
      notifications: notifications.slice(0, limit),
      count: pendingDoctors.length + openTickets.length
    });
  } catch (error) {
    console.error('Notifications API error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
