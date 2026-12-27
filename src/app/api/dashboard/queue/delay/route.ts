import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { hasPermissionDb } from '@/lib/check-permission';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { getDhakaDateBoundaries } from '@/lib/date-utils';
import { sendSms } from '@/lib/sms';

const delaySchema = z.object({
  chamberId: z.string(),
  delayMinutes: z.number().min(0),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'dashboard_queue_delay', 5, 60);
    if (isLimited) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });

    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    const payload = token ? await verifyUserSession(token) : null;
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const hasAccess = await hasPermissionDb(payload.userId, payload.role, 'can_manage_queue');
    if (!hasAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const result = delaySchema.safeParse(body);
    if (!result.success) return NextResponse.json({ error: 'Validation failed' }, { status: 400 });

    const { chamberId, delayMinutes } = result.data;

    if (payload.role === 'assistant') {
      const perm = await prisma.assistant_permissions.findFirst({
        where: {
          assistant_user_id: payload.userId,
          chamber_id: chamberId,
          can_manage_queue: true,
        },
      });
      if (!perm) {
        return NextResponse.json({ error: 'Forbidden: You do not have queue management permission for this chamber' }, { status: 403 });
      }
    }
    
    const rlsPrisma = getPrismaWithRls(payload);
    
    // get doctor info for sms
    const chamber = await rlsPrisma.chambers.findFirst({
      where: { id: chamberId },
      include: { doctor_profiles: { include: { users_doctor_profiles_user_idTousers: { select: { full_name: true } } } } }
    });
    
    if (!chamber) return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    const doctorId = chamber.doctor_id;

    if (delayMinutes > 0) {
       const { todayStart, todayEnd } = getDhakaDateBoundaries(new Date());
       
       // Explicitly filter by chamber_id AND appointment_date to only get Today's appointments for this specific doctor/chamber.
       
       // Save delay to token_counters for real-time patient UI updates
       await rlsPrisma.token_counters.updateMany({
         where: {
           chamber_id: chamberId,
           date: {
             gte: todayStart,
             lte: todayEnd,
           },
         },
         data: { delay_minutes: delayMinutes },
       });
       
       // Explicitly filter by chamber_id AND appointment_date to only get Today's appointments for this specific doctor/chamber.
       const todaysAppointments = await rlsPrisma.appointments.findMany({
         where: {
           chamber_id: chamberId,
           appointment_date: {
             gte: todayStart,
             lte: todayEnd,
           },
           status: 'scheduled' // Only notify patients waiting
         },
         include: {
           patient_profiles: true,
         }
       });

       for (const app of todaysAppointments) {
         const mobile = app.patient_profiles?.mobile;
         if (mobile) {
           const doctorName = chamber.doctor_profiles?.users_doctor_profiles_user_idTousers?.full_name || 'your doctor';
           const patientName = app.patient_profiles?.full_name || 'Patient';
           
           const msg = `Dear ${patientName}, your appointment with Dr. ${doctorName} today has been delayed by ${delayMinutes} minutes. We apologize for the inconvenience.`;
           
           // Fire and forget sms
           sendSms(mobile, msg, 'APPOINTMENT', doctorId).catch(console.error);
         }
       }
    }

    // Log the delay action
    prisma.audit_logs.create({
      data: {
        user_id: payload.userId,
        action: 'queue_delay_declared',
        entity: 'chambers',
        entity_id: chamberId,
        payload: { delayMinutes },
      },
    }).catch(() => {});

    return NextResponse.json({ success: true, message: `Delay set to ${delayMinutes} mins.` });
  } catch (error) {
    console.error('Delay API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
