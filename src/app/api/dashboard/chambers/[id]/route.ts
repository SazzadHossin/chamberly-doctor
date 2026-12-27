import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';

// ─── PATCH: Update chamber name, address, fees ───────────────────────────────
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    // Resolve doctor profile ID (subscription check requires doctor_profiles.id, not users.id)
    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true },
    });
    const doctorId = docProfile?.id || '';

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    const body = await request.json();
    // isDefault is ignored — DB has no is_default column; it's a UI-only concept
    const { nameEn, addressEn, firstVisitFee, followUpFee } = body;

    const chamber = await prisma.chambers.findFirst({
      where: { id, doctor_id: doctorId, deleted_at: null },
    });

    if (!chamber) {
      return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    }

    const updated = await prisma.chambers.update({
      where: { id },
      data: {
        ...(nameEn !== undefined && { name: nameEn.trim() }),
        ...(addressEn !== undefined && { address: addressEn.trim() }),
        ...(firstVisitFee !== undefined && { consultation_fee: firstVisitFee }),
        ...(followUpFee !== undefined && { followup_fee: followUpFee }),
        updated_at: new Date()
      },
    });

    return NextResponse.json({
      message: 'Chamber updated successfully',
      chamber: {
        id: updated.id,
        nameEn: updated.name,
        addressEn: updated.address,
        firstVisitFee: Number(updated.consultation_fee),
        followUpFee: Number(updated.followup_fee),
      },
    });
  } catch (error) {
    console.error('Chamber update error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}

// ─── DELETE: Soft-delete a chamber ──────────────────────────────────────────
export async function DELETE(
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'doctor' && payload.role !== 'assistant')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    let doctorId = '';
    if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      doctorId = docProfile?.id || '';
    } else if (payload.role === 'assistant') {
      const perm = await prisma.assistant_permissions.findFirst({
        where: {
          assistant_user_id: payload.userId,
          chamber_id: id,
          can_edit_chamber: true,
        },
        select: { doctor_id: true },
      });
      if (!perm) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to edit this chamber' }, { status: 403 });
      }
      doctorId = perm.doctor_id;
    }

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    const chamber = await prisma.chambers.findFirst({
      where: { id, doctor_id: doctorId, deleted_at: null },
    });

    if (!chamber) {
      return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    }

    // Don't allow deleting the chamber if future appointments exist
    const futureAppointments = await prisma.appointments.count({
      where: {
        chamber_id: id,
        status: 'scheduled',
        appointment_date: { gte: new Date() },
      },
    });

    if (futureAppointments > 0) {
      return NextResponse.json(
        { error: `Cannot delete chamber — it has ${futureAppointments} upcoming scheduled appointment(s). Please cancel them first.` },
        { status: 409 }
      );
    }

    await prisma.$transaction([
      prisma.chambers.update({
        where: { id },
        data: { deleted_at: new Date() },
      }),
      prisma.doctor_schedules.updateMany({
        where: { chamber_id: id, deleted_at: null },
        data: { deleted_at: new Date() },
      }),
    ]);

    return NextResponse.json({ message: 'Chamber deleted successfully' });
  } catch (error) {
    console.error('Chamber delete error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
