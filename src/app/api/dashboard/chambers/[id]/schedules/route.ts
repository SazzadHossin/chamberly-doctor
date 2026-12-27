import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';

interface ScheduleInput {
  day: number;
  startTime: string;
  endTime: string;
}



function timeToMinutes(time: string): number {
  const [hours, minutes] = (time || '00:00').split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function hasTimeOverlap(
  aStart: string, aEnd: string,
  bStart: string, bEnd: string
): boolean {
  const as = timeToMinutes(aStart);
  const ae = timeToMinutes(aEnd);
  const bs = timeToMinutes(bStart);
  const be = timeToMinutes(bEnd);
  return as < be && ae > bs;
}

function getDummyDateWithTime(timeStr: string): Date {
  const d = new Date('1970-01-01T00:00:00Z');
  const [h, m] = (timeStr || '00:00').split(':').map(Number);
  d.setUTCHours(h || 0, m || 0, 0, 0);
  return d;
}

function getTimeString(d: Date): string {
  const h = d.getUTCHours().toString().padStart(2, '0');
  const m = d.getUTCMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

export async function PUT(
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

    const subGuard = await requireActiveSubscription(payload.userId);
    if (subGuard) return subGuard;

    const body = await request.json();
    const { schedules }: { schedules: ScheduleInput[] } = body;

    if (!Array.isArray(schedules)) {
      return NextResponse.json({ error: 'schedules must be an array' }, { status: 400 });
    }

    // Validate each schedule: end_time must be strictly after start_time on the same day
    for (const s of schedules) {
      const startMins = timeToMinutes(s.startTime || '00:00');
      const endMins = timeToMinutes(s.endTime || '00:00');
      if (endMins <= startMins) {
        const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.day] ?? `Day ${s.day}`;
        return NextResponse.json(
          { error: `Invalid schedule for ${dayName}: End time (${s.endTime}) must be after Start time (${s.startTime}) on the same day. For shifts past midnight, set the schedule on the next day.` },
          { status: 400 }
        );
      }
    }

    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true },
    });
    const doctorId = docProfile?.id || '';

    const chamber = await prisma.chambers.findFirst({
      where: { id, doctor_id: doctorId, deleted_at: null },
    });

    if (!chamber) {
      return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    }

    if (schedules.length > 0) {
      const otherChambersSchedules = await prisma.doctor_schedules.findMany({
        where: {
          doctor_id: doctorId,
          deleted_at: null,
          chamber_id: { not: id },
          chambers: { deleted_at: null },
        },
        include: {
          chambers: { select: { name: true } },
        },
      });

      for (const newSched of schedules) {
        for (const existing of otherChambersSchedules) {
          if (existing.day_of_week !== newSched.day) continue;
          if (!existing.chambers) continue;

          const exStart = getTimeString(existing.start_time);
          const exEnd = getTimeString(existing.end_time);

          if (hasTimeOverlap(newSched.startTime, newSched.endTime, exStart, exEnd)) {
            const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][newSched.day];
            const chamberName = existing.chambers.name || 'Another Chamber';
            return NextResponse.json(
              {
                error: `Schedule conflict on ${dayName}: ${newSched.startTime}–${newSched.endTime} overlaps with "${chamberName}" (${exStart}–${exEnd}).`,
                conflictWith: chamberName,
                day: dayName,
              },
              { status: 409 }
            );
          }
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      // Soft-delete existing schedules (consistent with GET filter: where deleted_at = null)
      await tx.doctor_schedules.updateMany({
        where: { chamber_id: id },
        data: { deleted_at: new Date() },
      });

      if (schedules.length > 0) {
        await tx.doctor_schedules.createMany({
          data: schedules.map((s) => ({
            doctor_id: doctorId,
            chamber_id: id,
            day_of_week: s.day,
            start_time: getDummyDateWithTime(s.startTime),
            end_time: getDummyDateWithTime(s.endTime),
            // Pure serial mode: no slot-based scheduling
            max_patients: 99,
            consultation_duration: 0,
            buffer_time: 0,
          })),
        });
      }
    });

    const updated = await prisma.doctor_schedules.findMany({
      where: { chamber_id: id, deleted_at: null },
      orderBy: { day_of_week: 'asc' },
    });

    return NextResponse.json({
      message: 'Schedules updated successfully',
      schedules: updated.map((s) => ({
        id: s.id,
        day: s.day_of_week,
        startTime: getTimeString(s.start_time),
        endTime: getTimeString(s.end_time),
        maxPatients: s.max_patients,
        consultationDuration: s.consultation_duration,
        bufferTime: s.buffer_time,
      })),
    });
  } catch (error) {
    console.error('Schedule update error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}
