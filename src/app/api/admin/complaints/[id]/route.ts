import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

const complaintSchema = z.object({
  name_en: z.string().min(1),
  name_bn: z.string().optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const complaint = await prisma.symptoms.findUnique({ where: { id } });
    if (!complaint) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
      id: complaint.id,
      name_en: complaint.name,
      name_bn: '',
      status: 'active'
    });
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
    const data = complaintSchema.parse(body);

    const complaint = await prisma.symptoms.update({
      where: { id },
      data: {
        name: data.name_en
      }
    });

    await logAudit('update_complaints', 'Complaint', id, { updated: true });
    return NextResponse.json({ success: true, complaint });
  } catch (error) {
    console.error('Error updating complaint:', error);
    return NextResponse.json({ error: 'Failed to update complaint' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    await prisma.symptoms.delete({ where: { id } });
    await logAudit('delete_complaints', 'Complaint', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting complaint:', error);
    return NextResponse.json({ error: 'Failed to delete complaint' }, { status: 500 });
  }
}
