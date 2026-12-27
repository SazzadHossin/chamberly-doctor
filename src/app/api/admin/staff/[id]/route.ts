import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

const updatePermissionsSchema = z.object({
  can_approve_doctors: z.boolean().optional(),
  can_view_tickets: z.boolean().optional(),
  can_manage_billing: z.boolean().optional(),
  can_view_medicines: z.boolean().optional(),
  can_view_diagnoses: z.boolean().optional(),
  can_view_investigations: z.boolean().optional(),
  can_view_complaints: z.boolean().optional(),
  can_view_patients: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Missing staff ID' }, { status: 400 });

    const body = await request.json();
    const validated = updatePermissionsSchema.parse(body);

    const staffRecord = await prisma.users.findUnique({
      where: { id },
      include: { staff_permissions_staff_user: true },
    });

    if (!staffRecord || staffRecord.role !== 'support_staff') {
      return NextResponse.json({ error: 'Support staff not found' }, { status: 404 });
    }

    // Removed strict check on admin_user_id so any admin can edit support staff

    await prisma.$transaction(async (tx) => {
      if (validated.is_active !== undefined) {
        await tx.users.update({
          where: { id },
          data: { is_active: validated.is_active },
        });
      }

      const updateData: any = {};
      if (validated.can_approve_doctors !== undefined) updateData.can_manage_doctors = validated.can_approve_doctors;
      if (validated.can_view_tickets !== undefined) updateData.can_view_tickets = validated.can_view_tickets;
      if (validated.can_manage_billing !== undefined) updateData.can_manage_billing = validated.can_manage_billing;
      if (validated.can_view_medicines !== undefined) updateData.can_view_medicines = validated.can_view_medicines;
      if (validated.can_view_diagnoses !== undefined) updateData.can_view_diagnoses = validated.can_view_diagnoses;
      if (validated.can_view_investigations !== undefined) updateData.can_view_investigations = validated.can_view_investigations;
      if (validated.can_view_complaints !== undefined) updateData.can_view_complaints = validated.can_view_complaints;
      if (validated.can_view_patients !== undefined) updateData.can_view_patients = validated.can_view_patients;

      if (Object.keys(updateData).length > 0) {
        await tx.staff_permissions.update({
          where: { staff_user_id: id },
          data: updateData,
        });
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Update staff permissions error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to update staff permissions' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Missing staff ID' }, { status: 400 });

    const staffRecord = await prisma.users.findUnique({
      where: { id },
      include: { staff_permissions_staff_user: true },
    });

    if (!staffRecord || staffRecord.role !== 'support_staff') {
      return NextResponse.json({ error: 'Support staff not found' }, { status: 404 });
    }

    // Removed strict check on admin_user_id so any admin can delete/deactivate support staff

    // Rather than hard delete, we set is_active to false to preserve audit logs
    await prisma.users.update({
      where: { id },
      data: { is_active: false },
    });

    return NextResponse.json({ success: true, deactivated: true }, { status: 200 });
  } catch (error) {
    console.error('Deactivate staff API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
