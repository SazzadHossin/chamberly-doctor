import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

const medicineSchema = z.object({
  brand_name: z.string().min(1),
  generic_name: z.string().optional(),
  dosage_form: z.string().optional(),
  strength: z.string().optional(),
  manufacturer: z.string().optional(),
  status: z.string().default('active'),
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

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_view_medicines) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to view medicines' },
          { status: 403 }
        );
      }
    }

    const { id } = await params;
    const medicine = await prisma.drug_database.findUnique({ where: { id } });
    if (!medicine) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(medicine);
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
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Superadmin access required to update global medicines' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = medicineSchema.parse(body);

    const medicine = await prisma.drug_database.update({
      where: { id },
      data: {
        brand_name: data.brand_name,
        generic_name: data.generic_name || '',
        form: data.dosage_form || '',
        strength: data.strength || '',
        manufacturer: data.manufacturer || '',
        status: data.status,
      }
    });

    await logAudit('update_medicines', 'Medicine', id, { updated: true });
    return NextResponse.json({ success: true, medicine });
  } catch (error) {
    console.error('Error updating medicine:', error);
    return NextResponse.json({ error: 'Failed to update medicine' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Superadmin access required to delete global medicines' }, { status: 403 });
    }

    const { id } = await params;
    await prisma.drug_database.delete({ where: { id } });
    await logAudit('delete_medicines', 'Medicine', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting medicine:', error);
    return NextResponse.json({ error: 'Failed to delete medicine' }, { status: 500 });
  }
}
