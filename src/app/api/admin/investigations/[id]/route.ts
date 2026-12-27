import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

const investigationSchema = z.object({
  name_en: z.string().min(1),
  name_bn: z.string().optional(),
  category: z.string().optional(),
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
    const investigation = await prisma.investigations.findUnique({ where: { id } });
    if (!investigation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
      id: investigation.id,
      name_en: investigation.name,
      name_bn: '',
      category: 'General',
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
    const data = investigationSchema.parse(body);

    const investigation = await prisma.investigations.update({
      where: { id },
      data: {
        name: data.name_en
      }
    });

    await logAudit('update_investigations', 'Investigation', id, { updated: true });
    return NextResponse.json({ success: true, investigation });
  } catch (error) {
    console.error('Error updating investigation:', error);
    return NextResponse.json({ error: 'Failed to update investigation' }, { status: 500 });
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
    await prisma.investigations.delete({ where: { id } });
    await logAudit('delete_investigations', 'Investigation', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting investigation:', error);
    return NextResponse.json({ error: 'Failed to delete investigation' }, { status: 500 });
  }
}
