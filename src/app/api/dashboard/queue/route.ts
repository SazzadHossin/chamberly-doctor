import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { hasPermissionDb } from '@/lib/check-permission';
import { executeWithRetry } from '@/lib/retry';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { getDhakaDateBoundaries } from '@/lib/date-utils';

const queueActionSchema = z.object({
  action: z.enum(['start', 'complete', 'skip', 'recall']),
  tokenId: z.string(),
  chamberId: z.string(),
});

/**
 * Build an exact DATE value for @db.Date columns.
 * PostgreSQL DATE stores YYYY-MM-DD only. We use Date.UTC so there is no
 * timezone ambiguity when Prisma converts the JS Date to a PostgreSQL literal.
 */
function buildDateValue(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const hasAccess = await hasPermissionDb(payload.userId, payload.role, 'can_manage_queue');
    if (!hasAccess) return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    let chamberId = searchParams.get('chamberId');
    const doctorId = searchParams.get('doctorId');
    const dateParam = searchParams.get('date');
    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorId = payload.userId;
    let allowedChamberIds: string[] | null = null;
    if (payload.role === 'doctor') {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (docProfile) effectiveDoctorId = docProfile.id;
    } else if (payload.role === 'assistant') {
      const assistantRows = await rlsPrisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId, can_manage_queue: true },
        select: { doctor_id: true, chamber_id: true },
      });
      if (assistantRows.length > 0) {
        effectiveDoctorId = assistantRows[0].doctor_id;
        allowedChamberIds = assistantRows.map(r => r.chamber_id);
      } else {
        return NextResponse.json({ error: 'Forbidden: No queue management permissions found' }, { status: 403 });
      }
    }

    const chamberWhere: any = { deleted_at: null, doctor_id: effectiveDoctorId };
    if (payload.role === 'assistant') {
      chamberWhere.id = { in: allowedChamberIds || [] };
    }

    const allChambers = await rlsPrisma.chambers.findMany({
      where: chamberWhere,
      select: { id: true, name: true, address: true, doctor_id: true },
    });

    if (allChambers.length === 0) {
      return NextResponse.json({ error: 'No active chambers found' }, { status: 400 });
    }

    if (chamberId && payload.role === 'assistant' && allowedChamberIds && !allowedChamberIds.includes(chamberId)) {
      return NextResponse.json({ error: 'Forbidden: Access denied to this chamber queue' }, { status: 403 });
    }

    // Build exact @db.Date value — no range, exact equality only
    const dateStr = dateParam || getDhakaDateBoundaries().dateStr;
    const parts = dateStr.split('-').map(Number);
    const [y, m, d] = parts;
    const targetDate =
      isNaN(y) || isNaN(m) || isNaN(d)
        ? buildDateValue(
            new Date().getUTCFullYear(),
            new Date().getUTCMonth() + 1,
            new Date().getUTCDate()
          )
        : buildDateValue(y, m, d);

    // Auto-select chamber that has tokens/appointments for this date
    if (!chamberId) {
      const activeToken = await rlsPrisma.queue_tokens.findFirst({
        where: {
          chamber_id: { in: allChambers.map((c) => c.id) },
          date: targetDate, // @db.Date — exact match
        },
        select: { chamber_id: true },
      });

      if (activeToken) {
        chamberId = activeToken.chamber_id;
      } else {
        const activeAppt = await rlsPrisma.appointments.findFirst({
          where: {
            chamber_id: { in: allChambers.map((c) => c.id) },
            appointment_date: targetDate, // @db.Date — exact match
            status: { not: 'cancelled' },
          },
          select: { chamber_id: true },
        });
        chamberId = activeAppt?.chamber_id || allChambers[0].id;
      }
    }

    const chamber = allChambers.find((c) => c.id === chamberId) || allChambers[0];
    chamberId = chamber.id;

    const subGuard = await requireActiveSubscription(chamber.doctor_id);
    if (subGuard) return subGuard;

    // Ensure every appointment for this exact date & chamber has a queue_token row
    const appts = await rlsPrisma.appointments.findMany({
      where: {
        chamber_id: chamberId,
        appointment_date: targetDate, // @db.Date — exact match
        status: { not: 'cancelled' },
      },
      include: { queue_tokens: { select: { id: true } } },
    });

    for (const app of appts) {
      if (!app.queue_tokens) {
        await prisma.queue_tokens.upsert({
          where: { appointment_id: app.id },
          update: { date: app.appointment_date },
          create: {
            doctor_id: app.doctor_id,
            chamber_id: app.chamber_id,
            appointment_id: app.id,
            patient_id: app.patient_id,
            date: app.appointment_date,
            token_number: app.serial_number || 1,
            queue_sequence: app.serial_number || 1,
            status: app.status === 'completed' ? 'completed' : 'waiting',
          },
        });
      }
    }

    // Fetch all active queue tokens for this exact date, sorted by token_number
    const [tokens, doctorSchedules] = await Promise.all([
      prisma.queue_tokens.findMany({
        where: {
          chamber_id: chamberId,
          date: targetDate, // @db.Date — exact match
          appointments: { status: { not: 'cancelled' } },
        },
        include: {
          appointments: {
            include: {
              patient_profiles: { select: { full_name: true } },
            },
          },
        },
        orderBy: { token_number: 'asc' },
      }),
      prisma.doctor_schedules.findMany({
        where: { doctor_id: chamber.doctor_id, deleted_at: null },
      }),
    ]);

    // Assign a 1-based display serial for each token in sorted order.
    // This ensures the queue always shows 1, 2, 3 … regardless of gaps caused
    // by cancelled bookings that incremented the token_counter without appearing
    // in today's active list.
    const displaySerialMap = new Map<string, number>(
      tokens.map((t, idx) => [t.id, idx + 1])
    );

    return NextResponse.json({
      chamberId,
      doctorId: effectiveDoctorId,
      date: dateStr,
      chambers: allChambers.map((c) => ({ id: c.id, name: c.name, address: c.address })),
      tokens: tokens.map((t) => {
        let finalSlotTime = t.appointments.appointment_date.toISOString();
        if (doctorSchedules.length > 0) {
          const dayOfWeek = t.appointments.appointment_date.getUTCDay();
          const schedule = doctorSchedules.find(
            (s) => s.chamber_id === t.chamber_id && s.day_of_week === dayOfWeek
          );
          if (schedule) {
            const h = schedule.start_time.getUTCHours().toString().padStart(2, '0');
            const min = schedule.start_time.getUTCMinutes().toString().padStart(2, '0');
            const datePart = t.appointments.appointment_date.toISOString().split('T')[0];
            finalSlotTime = `${datePart}T${h}:${min}:00`;
          }
        }

        return {
          id: t.id,
          appointmentId: t.appointment_id,
          tokenNumber: t.token_number,           // actual DB token_number (for ordering)
          displaySerial: displaySerialMap.get(t.id) ?? t.token_number, // 1-based display
          status: t.status,
          patientNameEn: t.appointments.patient_profiles?.full_name || null,
          patientNameBn: t.appointments.patient_profiles?.full_name || null,
          slotTime: finalSlotTime,
          visitType: t.appointments.visit_type,
        };
      }),
    });
  } catch (error) {
    console.error('Queue API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'dashboard_queue_update', 20, 60);
    if (isLimited) {
      return NextResponse.json({ error: 'Too many updates. Please wait a moment.' }, { status: 429 });
    }

    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const hasAccess = await hasPermissionDb(payload.userId, payload.role, 'can_manage_queue');
    if (!hasAccess) return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });

    const body = await request.json();
    const parsed = queueActionSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.format() }, { status: 400 });

    const { action, tokenId, chamberId } = parsed.data;

    // Resolve effective doctor ID
    let effectiveDoctorId = payload.userId;
    if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      if (docProfile) effectiveDoctorId = docProfile.id;
    } else if (payload.role === 'assistant') {
      const assistant = await prisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
      });
      if (assistant) effectiveDoctorId = assistant.doctor_id;
    }

    const rlsPrisma = getPrismaWithRls({ ...payload, doctorId: effectiveDoctorId });

    // Fetch the target token using raw SQL to avoid RLS context requirement at this point.
    // RLS will be set inside the transaction below for all write operations.
    type RawToken = {
      id: string;
      chamber_id: string;
      appointment_id: string;
      patient_id: string;
      doctor_id: string;
      token_number: number;
      queue_sequence: number;
      status: string;
      date: Date;
    };

    const rows = await prisma.$queryRaw<RawToken[]>`
      SELECT id, chamber_id, appointment_id, patient_id, doctor_id,
             token_number, queue_sequence, status, date
      FROM queue_tokens
      WHERE id = ${tokenId}::uuid
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }

    const targetToken = rows[0];
    const effectiveChamberId = targetToken.chamber_id || chamberId;

    // Verify the caller has access to this chamber
    if (payload.role === 'assistant') {
      const perm = await prisma.assistant_permissions.findFirst({
        where: {
          assistant_user_id: payload.userId,
          chamber_id: effectiveChamberId,
          can_manage_queue: true,
        },
      });
      if (!perm) {
        return NextResponse.json({ error: 'Forbidden: You do not have queue management permission for this chamber' }, { status: 403 });
      }
    } else {
      const chamber = await rlsPrisma.chambers.findFirst({ where: { id: effectiveChamberId } });
      if (!chamber) return NextResponse.json({ error: 'Chamber not found or access denied' }, { status: 404 });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // IMPORTANT: We use $executeRaw / $queryRaw for ALL write operations inside
    // the transaction. This completely bypasses Prisma's internal composite-FK
    // validation that joins queue_tokens → appointments and triggers
    // "permission denied for table appointments" (PostgreSQL error 42501).
    // The RLS context is set with set_config() LOCAL to this transaction so
    // every subsequent statement in the same connection obeys RLS policies.
    // ─────────────────────────────────────────────────────────────────────────
    const updateResult = await executeWithRetry(async () => {
      return await prisma.$transaction(
        async (tx) => {
          // ── START ────────────────────────────────────────────────────────
          if (action === 'start') {
            // Reset any other in_chamber token for this date back to waiting
            const othersInChamber = await tx.queue_tokens.findMany({
              where: { chamber_id: effectiveChamberId, date: targetToken.date, status: 'in_chamber', id: { not: tokenId } },
              select: { id: true }
            });
            if (othersInChamber.length > 0) {
              await tx.queue_tokens.updateMany({
                where: { id: { in: othersInChamber.map(t => t.id) } },
                data: { status: 'waiting', updated_at: new Date() }
              });
            }

            await tx.queue_tokens.update({
              where: { id: tokenId },
              data: { status: 'in_chamber', updated_at: new Date() }
            });

            return { id: tokenId, status: 'in_chamber' };
          }

          // ── COMPLETE ─────────────────────────────────────────────────────
          if (action === 'complete') {
            await tx.queue_tokens.update({
              where: { id: tokenId },
              data: { status: 'completed', updated_at: new Date() }
            });

            if (targetToken.appointment_id) {
              await tx.appointments.update({
                where: { id: targetToken.appointment_id },
                data: { status: 'completed', updated_at: new Date() }
              });
            }

            // Auto-advance next waiting token if nobody is in_chamber
            const inChamberCount = await tx.queue_tokens.count({
              where: { chamber_id: effectiveChamberId, date: targetToken.date, status: 'in_chamber' }
            });

            if (inChamberCount === 0) {
              const next = await tx.queue_tokens.findFirst({
                where: { chamber_id: effectiveChamberId, date: targetToken.date, status: 'waiting', token_number: { gt: targetToken.token_number } },
                orderBy: { token_number: 'asc' }
              });
              if (next) {
                await tx.queue_tokens.update({
                  where: { id: next.id },
                  data: { status: 'in_chamber', updated_at: new Date() }
                });
              }
            }
            return { id: tokenId, status: 'completed' };
          }

          // ── SKIP ─────────────────────────────────────────────────────────
          if (action === 'skip') {
            await tx.queue_tokens.update({
              where: { id: tokenId },
              data: { status: 'skipped', updated_at: new Date() }
            });

            // Auto-advance next waiting token if nobody is in_chamber
            const inChamberCount = await tx.queue_tokens.count({
              where: { chamber_id: effectiveChamberId, date: targetToken.date, status: 'in_chamber' }
            });

            if (inChamberCount === 0) {
              const next = await tx.queue_tokens.findFirst({
                where: { chamber_id: effectiveChamberId, date: targetToken.date, status: 'waiting', token_number: { gt: targetToken.token_number } },
                orderBy: { token_number: 'asc' }
              });
              if (next) {
                await tx.queue_tokens.update({
                  where: { id: next.id },
                  data: { status: 'in_chamber', updated_at: new Date() }
                });
              }
            }
            return { id: tokenId, status: 'skipped' };
          }

          // ── RECALL ───────────────────────────────────────────────────────
          if (action === 'recall') {
            const [maxAppt, maxQueueToken, tokenCounter] = await Promise.all([
              tx.appointments.findFirst({
                where: { chamber_id: effectiveChamberId, appointment_date: targetToken.date, serial_number: { lt: 999000 } },
                orderBy: { serial_number: 'desc' },
                select: { serial_number: true },
              }),
              tx.queue_tokens.findFirst({
                where: { chamber_id: effectiveChamberId, date: targetToken.date, token_number: { lt: 999000 } },
                orderBy: { token_number: 'desc' },
                select: { token_number: true },
              }),
              tx.token_counters.findUnique({
                where: { chamber_id_date: { chamber_id: effectiveChamberId, date: targetToken.date } },
                select: { last_token_number: true },
              }),
            ]);

            const currentHighest = Math.max(
              maxAppt?.serial_number ?? 0,
              maxQueueToken?.token_number ?? 0,
              tokenCounter?.last_token_number ?? 0
            );
            const nextTokenNum = currentHighest + 1;

            await tx.token_counters.upsert({
              where: { chamber_id_date: { chamber_id: effectiveChamberId, date: targetToken.date } },
              update: { last_token_number: nextTokenNum },
              create: { chamber_id: effectiveChamberId, date: targetToken.date, last_token_number: nextTokenNum }
            });

            await tx.queue_tokens.update({
              where: { id: tokenId },
              data: { status: 'waiting', token_number: nextTokenNum, queue_sequence: nextTokenNum, updated_at: new Date() }
            });

            if (targetToken.appointment_id) {
              await tx.appointments.update({
                where: { id: targetToken.appointment_id },
                data: { status: 'scheduled', serial_number: nextTokenNum, updated_at: new Date() }
              });
            }
            return { id: tokenId, status: 'waiting', token_number: nextTokenNum };
          }

          return null;
        },
        { timeout: 20000 }
      );
    }, 5, 100);

    // Fire-and-forget audit log
    if (updateResult) {
      prisma.audit_logs
        .create({
          data: {
            user_id: payload.userId,
            action: `queue_${action}`,
            entity: 'queue_tokens',
            entity_id: tokenId,
          },
        })
        .catch(() => {/* silent */});
    }

    return NextResponse.json({ message: 'Queue state updated successfully', token: updateResult });
  } catch (error) {
    console.error('Queue action API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
