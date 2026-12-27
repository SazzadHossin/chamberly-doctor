import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { hasPermissionDb, canManageDoctorResource } from '@/lib/check-permission';
import { prisma } from '@/lib/prisma';
import { isWithinLimit, UNLIMITED } from '@/lib/plan-limits';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedDoctorId = searchParams.get('doctorId');
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);

    // Context resolution: Determine the effective doctorId based on role
    let effectiveDoctorId: string | null = null;
    
    let allowedChamberIds: string[] | null = null;
    if (payload.role === 'assistant') {
      const assistantRows = await prisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true, chamber_id: true },
      });
      if (assistantRows.length > 0) {
        effectiveDoctorId = requestedDoctorId || assistantRows[0].doctor_id;
        allowedChamberIds = assistantRows
          .filter(r => !effectiveDoctorId || r.doctor_id === effectiveDoctorId)
          .map(r => r.chamber_id);
      } else {
        effectiveDoctorId = null;
        allowedChamberIds = [];
      }
    } else if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      effectiveDoctorId = requestedDoctorId || docProfile?.id || null;
    }

    if (effectiveDoctorId) {
        const subGuard = await requireActiveSubscription(effectiveDoctorId);
        if (subGuard) return subGuard;
    }

    // Backend security guard: Verify caller can access this doctor's data
    if (effectiveDoctorId) {
      const canManageResource = await canManageDoctorResource(payload, effectiveDoctorId);
      if (!canManageResource) {
        return NextResponse.json({ error: 'Forbidden: Cannot access chambers for this doctor' }, { status: 403 });
      }
    }

    // Build query scope
    const whereScope: any = {};
    if (effectiveDoctorId) {
      whereScope.doctor_id = effectiveDoctorId;
    }
    if (payload.role === 'assistant') {
      whereScope.id = { in: allowedChamberIds || [] };
    }

    // Fetch chambers with RLS
    // In RLS, it will automatically filter down to accessible chambers!
    const chambers = await rlsPrisma.chambers.findMany({
      where: {
        ...whereScope,
        deleted_at: null
      },
      include: {
        doctor_schedules: {
          orderBy: { day_of_week: 'asc' },
          where: { deleted_at: null }
        },
        _count: {
          select: {
            appointments: {
              where: {
                OR: [
                  { status: 'completed' },
                  { consultation_billings: { payment_status: 'paid' } }
                ]
              }
            }
          },
        },
      },
      orderBy: { created_at: 'asc' },
    });

    // Fetch subscription limits so the UI can show usage
    let maxChambers = 1;
    if (effectiveDoctorId) {
      const sub = await prisma.subscriptions.findUnique({
        where: { doctor_id: effectiveDoctorId },
        include: { subscription_plans: true }
      });
      maxChambers = sub?.subscription_plans?.max_chambers ?? 1;
    }

    const currentChamberCount = chambers.length;

    return NextResponse.json({
      chambers: chambers.map((ch, index) => ({
        id: ch.id,
        nameEn: ch.name,
        nameBn: ch.name,
        addressEn: ch.address,
        addressBn: ch.address,
        city: ch.city,
        phone: ch.phone,
        firstVisitFee: Number(ch.consultation_fee),
        followUpFee: Number(ch.followup_fee),
        // First chamber in the list (ordered by created_at asc) is treated as the default
        isDefault: index === 0,
        // Since we filter deleted_at: null above, all returned chambers are active
        isActive: true,
        totalAppointments: ch._count.appointments,
        schedules: ch.doctor_schedules.map((s) => {
          const formatTimeToHHMM = (val: any) => {
            if (!val) return "";
            if (val instanceof Date) {
              const h = val.getUTCHours().toString().padStart(2, "0");
              const m = val.getUTCMinutes().toString().padStart(2, "0");
              return `${h}:${m}`;
            }
            if (typeof val === "string" && val.includes("T")) {
              const d = new Date(val);
              const h = d.getUTCHours().toString().padStart(2, "0");
              const m = d.getUTCMinutes().toString().padStart(2, "0");
              return `${h}:${m}`;
            }
            return String(val || "");
          };

          return {
            id: s.id,
            day: s.day_of_week,
            startTime: formatTimeToHHMM(s.start_time),
            endTime: formatTimeToHHMM(s.end_time),
            consultationDuration: s.consultation_duration ?? 15,
            bufferTime: s.buffer_time ?? 0,
            maxPatients: s.max_patients,
          };
        }),
      })),
      limitInfo: {
        current: currentChamberCount,
        max: maxChambers,
        isUnlimited: maxChambers >= UNLIMITED,
      },
    });
  } catch (error) {
    console.error('Chambers list API error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Assistants must have can_edit_chamber to create/modify chambers
    // Doctors always pass this check (hasPermissionDb returns true for role=doctor)
    const hasAccess = await hasPermissionDb(payload.userId, payload.role, 'can_edit_chamber');
    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage chambers' }, { status: 403 });
    }

    const body = await request.json();
    const { nameEn, addressEn, city, phone, firstVisitFee, followUpFee, schedules } = body;

    if (!nameEn?.trim() || !addressEn?.trim()) {
      return NextResponse.json({ error: 'Name and address are required' }, { status: 400 });
    }

    // Validate schedules: end_time must be strictly after start_time on the same day
    if (Array.isArray(schedules)) {
      for (const s of schedules) {
        const startParts = (s.startTime || '').split(':').map(Number);
        const endParts = (s.endTime || '').split(':').map(Number);
        const startMins = (startParts[0] || 0) * 60 + (startParts[1] || 0);
        const endMins = (endParts[0] || 0) * 60 + (endParts[1] || 0);
        if (endMins <= startMins) {
          const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.day] ?? `Day ${s.day}`;
          return NextResponse.json(
            { error: `Invalid schedule for ${dayName}: End time (${s.endTime}) must be after Start time (${s.startTime}) on the same day. For shifts past midnight, set the schedule on the next day.` },
            { status: 400 }
          );
        }
      }
    }

    const rlsPrisma = getPrismaWithRls(payload);

    // Resolve doctor_id (assistants map to their doctor, doctors map to their profile)
    let doctorId = payload.userId;
    if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true },
      });
      if (!assistant) {
        return NextResponse.json({ error: 'Assistant profile not found' }, { status: 404 });
      }
      doctorId = assistant.doctor_id || '';
    } else if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      doctorId = docProfile?.id || '';
    }

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    // Validate schedule overlap with other chambers
    if (Array.isArray(schedules) && schedules.length > 0) {
      const existingSchedules = await prisma.doctor_schedules.findMany({
        where: {
          doctor_id: doctorId,
          deleted_at: null,
          chambers: { deleted_at: null },
        },
        include: {
          chambers: { select: { name: true } },
        },
      });

      const timeToMins = (t: string) => {
        const [h, m] = (t || '00:00').split(':').map(Number);
        return (h || 0) * 60 + (m || 0);
      };

      const getAbsoluteRange = (day: number, start: string, end: string) => {
        const sM = day * 1440 + timeToMins(start);
        let eM = day * 1440 + timeToMins(end);
        if (timeToMins(end) <= timeToMins(start)) eM += 1440;
        return { sM, eM };
      };

      const WEEK_MINS = 7 * 1440;

      for (const newSched of schedules) {
        for (const existing of existingSchedules) {
          if (!existing.chambers) continue;

          const exStartH = existing.start_time.getUTCHours().toString().padStart(2, '0');
          const exStartM = existing.start_time.getUTCMinutes().toString().padStart(2, '0');
          const exEndH = existing.end_time.getUTCHours().toString().padStart(2, '0');
          const exEndM = existing.end_time.getUTCMinutes().toString().padStart(2, '0');
          const exStart = `${exStartH}:${exStartM}`;
          const exEnd = `${exEndH}:${exEndM}`;

          const a = getAbsoluteRange(newSched.day, newSched.startTime, newSched.endTime);
          const b = getAbsoluteRange(existing.day_of_week, exStart, exEnd);

          let isOverlap = a.sM < b.eM && a.eM > b.sM;
          if (!isOverlap && a.eM > WEEK_MINS) {
            isOverlap = (a.sM - WEEK_MINS) < b.eM && (a.eM - WEEK_MINS) > b.sM;
          }
          if (!isOverlap && b.eM > WEEK_MINS) {
            isOverlap = a.sM < (b.eM - WEEK_MINS) && a.eM > (b.sM - WEEK_MINS);
          }

          if (isOverlap) {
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

    // Check resource-level guard
    const canManageResource = await canManageDoctorResource(payload, doctorId);
    if (!canManageResource) {
      return NextResponse.json({ error: 'Forbidden: Cannot manage resources for this doctor' }, { status: 403 });
    }

    // Enforce subscription chamber limit
    const sub = await prisma.subscriptions.findUnique({
      where: { doctor_id: doctorId },
      include: { subscription_plans: true }
    });
    const maxChambers = sub?.subscription_plans?.max_chambers ?? 1;

    const currentChamberCount = await prisma.chambers.count({
      where: { doctor_id: doctorId, deleted_at: null },
    });
    
    if (!isWithinLimit(currentChamberCount, maxChambers)) {
      return NextResponse.json(
        {
          error: `Chamber limit reached. Your plan allows up to ${maxChambers >= UNLIMITED ? 'unlimited' : maxChambers} chamber${maxChambers === 1 ? '' : 's'}. Please upgrade your subscription.`,
          code: 'CHAMBER_LIMIT_REACHED',
          limit: maxChambers,
          current: currentChamberCount,
        },
        { status: 403 }
      );
    }

    const cleanChamberName = nameEn.trim();
    const cleanChamberAddress = addressEn.trim();

    // Prevent duplicate active chambers with the same name for this doctor
    const existingChamber = await rlsPrisma.chambers.findFirst({
      where: {
        doctor_id: doctorId,
        name: { equals: cleanChamberName, mode: 'insensitive' },
        deleted_at: null,
      },
      select: { id: true, name: true },
    });

    if (existingChamber) {
      return NextResponse.json(
        {
          error: `A chamber with the name "${cleanChamberName}" already exists for this doctor. Please choose a different name.`,
          code: 'DUPLICATE_CHAMBER_NAME',
        },
        { status: 409 }
      );
    }

    const result = await rlsPrisma.$transaction(async (tx) => {
      // Re-verify inside transaction to prevent concurrent race condition duplicates
      const raceChamber = await tx.chambers.findFirst({
        where: {
          doctor_id: doctorId,
          name: { equals: cleanChamberName, mode: 'insensitive' },
          deleted_at: null,
        },
        select: { id: true },
      });

      if (raceChamber) {
        throw new Error('DUPLICATE_CHAMBER_CONCURRENT');
      }

      const chamber = await tx.chambers.create({
        data: {
          doctor_id: doctorId,
          name: cleanChamberName,
          address: cleanChamberAddress,
          city: city?.trim() || '',
          phone: phone?.trim() || '',
          consultation_fee: firstVisitFee ?? 0,
          followup_fee: followUpFee ?? 0,
        },
      });

      if (Array.isArray(schedules) && schedules.length > 0) {
        await tx.doctor_schedules.createMany({
          data: schedules.map((s: any) => {
            const timeToMins = (t: string) => {
              const [h, m] = (t || '00:00').split(':').map(Number);
              return (h || 0) * 60 + (m || 0);
            };
            const sMins = timeToMins(s.startTime);
            const eMins = timeToMins(s.endTime);
            const isNextDay = eMins <= sMins;

            const getDummyDateWithTime = (t: string, nextDay: boolean) => {
              const d = new Date('1970-01-01T00:00:00Z');
              const [h, m] = (t || '09:00').split(':').map(Number);
              d.setUTCHours(h || 0, m || 0, 0, 0);
              if (nextDay) d.setUTCDate(d.getUTCDate() + 1);
              return d;
            };

            return {
              chamber_id: chamber.id,
              doctor_id: doctorId,
              day_of_week: s.day,
              start_time: getDummyDateWithTime(s.startTime, false),
              end_time: getDummyDateWithTime(s.endTime, isNextDay),
              // Pure serial mode: no slot-based scheduling
              max_patients: 99,
              consultation_duration: 0,
              buffer_time: 0,
            };
          }),
        });
      }

      if (payload.role === 'assistant') {
        const basePerm = await tx.assistant_permissions.findFirst({
          where: { assistant_user_id: payload.userId, doctor_id: doctorId }
        });
        await tx.assistant_permissions.create({
          data: {
            assistant_user_id: payload.userId,
            doctor_id: doctorId,
            chamber_id: chamber.id,
            can_manage_queue: basePerm?.can_manage_queue ?? true,
            can_manage_appointments: basePerm?.can_manage_appointments ?? true,
            can_collect_billing: basePerm?.can_collect_billing ?? true,
            can_view_reports: basePerm?.can_view_reports ?? false,
            can_edit_chamber: basePerm?.can_edit_chamber ?? true,
            can_manage_support: basePerm?.can_manage_support ?? false,
          }
        });
      }

      return chamber;
    });

    // Fire-and-forget activity log using standard admin prisma since it's just a log
    prisma.audit_logs.create({
      data: {
        user_id: payload.userId,
        action: 'chamber_created',
        entity: 'chamber',
        entity_id: result.id,
      },
    }).catch(() => { /* silent */ });

    return NextResponse.json({ message: 'Chamber created successfully', chamberId: result.id }, { status: 201 });
  } catch (error: any) {
    if (error?.message === 'DUPLICATE_CHAMBER_CONCURRENT') {
      return NextResponse.json(
        {
          error: `A chamber with this name already exists or is being created for this doctor.`,
          code: 'DUPLICATE_CHAMBER_NAME',
        },
        { status: 409 }
      );
    }
    console.error('Chamber create error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
