import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

const updateAssistantSchema = z.object({
  permissions: z.object({
    can_manage_queue: z.boolean().optional(),
    can_manage_appointments: z.boolean().optional(),
    can_collect_billing: z.boolean().optional(),
    can_edit_chamber: z.boolean().optional(),
    can_manage_support: z.boolean().optional(),
    can_view_reports: z.boolean().optional(),
  }).optional(),
  name: z.string().optional(),
  is_active: z.boolean().optional(),
  chamberIds: z.array(z.string()).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Missing assistant ID' }, { status: 400 });

    const body = await request.json();
    const validated = updateAssistantSchema.parse(body);
    const rlsPrisma = getPrismaWithRls(payload);

    const profile = await rlsPrisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true }
    });
    const effectiveDoctorId = profile?.id;
    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    // Verify this assistant belongs to this doctor
    const assistantRecord = await prisma.users.findUnique({
      where: { id },
      include: {
        assistant_permissions: {
          where: { doctor_id: effectiveDoctorId },
        },
      },
    });

    if (!assistantRecord || assistantRecord.role !== 'assistant' || assistantRecord.assistant_permissions.length === 0) {
      return NextResponse.json({ error: 'Assistant not found or forbidden' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (validated.is_active !== undefined || validated.name !== undefined) {
        const updateUserData: any = {};
        if (validated.is_active !== undefined) updateUserData.is_active = validated.is_active;
        if (validated.name !== undefined) updateUserData.full_name = validated.name;

        await tx.users.update({
          where: { id },
          data: updateUserData,
        });
      }

      // Update permissions if provided
      const updateData: any = {};
      if (validated.permissions) {
        const p = validated.permissions;
        if (p.can_manage_queue !== undefined) updateData.can_manage_queue = p.can_manage_queue;
        if (p.can_manage_appointments !== undefined) updateData.can_manage_appointments = p.can_manage_appointments;
        if (p.can_collect_billing !== undefined) updateData.can_collect_billing = p.can_collect_billing;
        if (p.can_view_reports !== undefined) updateData.can_view_reports = p.can_view_reports;
        if (p.can_edit_chamber !== undefined) updateData.can_edit_chamber = p.can_edit_chamber;
        if (p.can_manage_support !== undefined) updateData.can_manage_support = p.can_manage_support;
      }

      // Handle chambers update
      if (validated.chamberIds !== undefined) {
        if (validated.chamberIds.length === 0) {
          throw new Error('At least one chamber must be assigned to the assistant');
        }

        const existingChamberIds = assistantRecord.assistant_permissions.map(p => p.chamber_id);
        const newChamberIds = validated.chamberIds;

        const toAdd = newChamberIds.filter(c => !existingChamberIds.includes(c));
        const toRemove = existingChamberIds.filter(c => !newChamberIds.includes(c));
        const toUpdate = existingChamberIds.filter(c => newChamberIds.includes(c));

        // 1. Remove permissions for unselected chambers
        if (toRemove.length > 0) {
          await tx.assistant_permissions.deleteMany({
            where: {
              assistant_user_id: id,
              doctor_id: effectiveDoctorId,
              chamber_id: { in: toRemove }
            }
          });
        }

        // 2. Add permissions for newly selected chambers (using default or provided flags)
        for (const chamberId of toAdd) {
           // Base permissions from the first existing permission so they inherit current rules
           const basePerm = assistantRecord.assistant_permissions[0];
           
           await tx.assistant_permissions.create({
             data: {
               assistant_user_id: id,
               doctor_id: effectiveDoctorId,
               chamber_id: chamberId,
               can_manage_queue: updateData.can_manage_queue ?? basePerm.can_manage_queue,
               can_manage_appointments: updateData.can_manage_appointments ?? basePerm.can_manage_appointments,
               can_collect_billing: updateData.can_collect_billing ?? basePerm.can_collect_billing,
               can_view_reports: updateData.can_view_reports ?? basePerm.can_view_reports,
               can_edit_chamber: updateData.can_edit_chamber ?? basePerm.can_edit_chamber,
               can_manage_support: updateData.can_manage_support ?? basePerm.can_manage_support,
             }
           });
        }

        // 3. Update remaining chambers with the new flags
        if (toUpdate.length > 0 && Object.keys(updateData).length > 0) {
          await tx.assistant_permissions.updateMany({
            where: {
              assistant_user_id: id,
              doctor_id: effectiveDoctorId,
              chamber_id: { in: toUpdate }
            },
            data: updateData,
          });
        }
      } else if (Object.keys(updateData).length > 0) {
        // If chamberIds not provided, just update existing
        await tx.assistant_permissions.updateMany({
          where: { assistant_user_id: id, doctor_id: effectiveDoctorId },
          data: updateData,
        });
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Update assistant permissions error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: (error as any).errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || 'Failed to update assistant' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Missing assistant ID' }, { status: 400 });

    const rlsPrisma = getPrismaWithRls(payload);

    const profile = await rlsPrisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true }
    });
    const effectiveDoctorId = profile?.id;
    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    // Verify this assistant belongs to this doctor
    const assistantRecord = await prisma.users.findUnique({
      where: { id },
      include: {
        assistant_permissions: {
          where: { doctor_id: effectiveDoctorId },
        },
      },
    });

    if (!assistantRecord || assistantRecord.role !== 'assistant' || assistantRecord.assistant_permissions.length === 0) {
      return NextResponse.json({ error: 'Assistant not found or forbidden' }, { status: 404 });
    }

    // Remove permissions for this doctor, freeing up the subscription limit slot.
    // If the assistant has no other permissions left, we also set the user as inactive.
    await prisma.$transaction(async (tx) => {
      await tx.assistant_permissions.deleteMany({
        where: { assistant_user_id: id, doctor_id: effectiveDoctorId }
      });

      const remainingPerms = await tx.assistant_permissions.count({
        where: { assistant_user_id: id }
      });

      if (remainingPerms === 0) {
        await tx.users.update({
          where: { id },
          data: { is_active: false },
        });
      }
    });

    return NextResponse.json({ success: true, deactivated: true }, { status: 200 });
  } catch (error) {
    console.error('Deactivate assistant API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
