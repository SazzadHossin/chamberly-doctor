import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { getDhakaDateBoundaries } from '@/lib/date-utils';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('token')?.value;
    if (!tokenCookie) return new Response('Unauthorized', { status: 401 });

    const payload = await verifyUserSession(tokenCookie);
    if (!payload || payload.role !== 'patient') {
      return new Response('Unauthorized', { status: 401 });
    }

    // Verify ownership (self or family member)
    const patientProfile = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId },
    });
    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
    });
    const allIds = patientProfile
      ? [patientProfile.id, ...dependents.map((d) => d.dependent_patient_profile_id)]
      : [];

    const appointment = await prisma.appointments.findUnique({
      where: { id },
      select: {
        patient_id: true,
        chamber_id: true,
        doctor_id: true,
        queue_tokens: { select: { token_number: true, status: true } },
      },
    });

    if (!appointment || !allIds.includes(appointment.patient_id)) {
      return new Response('Not Found', { status: 404 });
    }

    const chamberId = appointment.chamber_id;
    const doctorId = appointment.doctor_id;
    const myToken = appointment.queue_tokens?.token_number ?? null;

    // Get consultation duration for wait estimate
    const schedule = await prisma.doctor_schedules.findFirst({
      where: { chamber_id: chamberId, doctor_id: doctorId, deleted_at: null },
      select: { consultation_duration: true },
    });
    const durationMinutes = schedule?.consultation_duration ?? 15;

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let isClosed = false;
        let lastPayload = '';

        const pushData = async () => {
          if (isClosed) return;
          try {
            const { todayStart, todayEnd } = getDhakaDateBoundaries();

            // Find current token being served in this chamber today
            const currentToken = await prisma.queue_tokens.findFirst({
              where: {
                chamber_id: chamberId,
                date: { gte: todayStart, lte: todayEnd },
                status: 'in_chamber',
              },
              select: { token_number: true },
            });

            // Re-check appointment status
            const freshAppt = await prisma.appointments.findUnique({
              where: { id },
              select: {
                status: true,
                queue_tokens: { select: { token_number: true, status: true } },
              },
            });

            const currentServing = currentToken?.token_number ?? 0;
            const freshMyToken = freshAppt?.queue_tokens?.token_number ?? null;

            const patientsAhead =
              freshMyToken != null && currentServing > 0
                ? Math.max(0, freshMyToken - currentServing)
                : freshMyToken != null
                ? freshMyToken - 1
                : 0;

            const data = {
              status: freshAppt?.queue_tokens?.status ?? 'no_token',
              appointmentStatus: freshAppt?.status ?? 'scheduled',
              currentServing,
              myToken: freshMyToken,
              patientsAhead,
              estimatedWaitMinutes: patientsAhead * durationMinutes,
              isPaused: false,
            };

            const serialized = JSON.stringify(data);
            if (serialized === lastPayload) {
              // Heartbeat comment to keep SSE connection alive without client React re-renders
              controller.enqueue(encoder.encode(': heartbeat\n\n'));
              return;
            }

            lastPayload = serialized;
            controller.enqueue(encoder.encode(`data: ${serialized}\n\n`));
          } catch (e) {
            console.error('Patient SSE Error:', e);
          }
        };

        await pushData();
        const interval = setInterval(pushData, 8000);

        request.signal.addEventListener('abort', () => {
          isClosed = true;
          clearInterval(interval);
          try { controller.close(); } catch { /* ignore */ }
        });
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return new Response('Internal Server Error', { status: 500 });
  }
}
