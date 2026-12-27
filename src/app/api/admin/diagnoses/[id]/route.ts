import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

const diagnosisSchema = z.object({
  name: z.string().min(1),
  icd10_code: z.string().optional(),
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
    const diagnosis = await prisma.diagnoses.findUnique({ where: { id } });
    if (!diagnosis) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(diagnosis);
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
    const data = diagnosisSchema.parse(body);

    const diagnosis = await prisma.diagnoses.update({
      where: { id },
      data: {
        name: data.name,
        icd10_code: data.icd10_code || null,
      }
    });

    await logAudit('update_diagnoses', 'Diagnosis', id, { updated: true });
    return NextResponse.json({ success: true, diagnosis });
  } catch (error) {
    console.error('Error updating diagnosis:', error);
    return NextResponse.json({ error: 'Failed to update diagnosis' }, { status: 500 });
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
    await prisma.diagnoses.delete({ where: { id } });
    await logAudit('delete_diagnoses', 'Diagnosis', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting diagnosis:', error);
    return NextResponse.json({ error: 'Failed to delete diagnosis' }, { status: 500 });
  }
}
