import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendSms } from '@/lib/sms';

export async function GET(request: Request) {
  try {
    // 1. Verify cron secret (Vercel Cron standard / custom Bearer or header)
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    
    const incomingSecret = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : request.headers.get('x-cron-secret');

    if (cronSecret && incomingSecret !== cronSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const pendingDoctors = await prisma.doctor_profiles.findMany({
      where: {
        verification_status: 'pending',
        deleted_at: null,
      },
      include: {
        users_doctor_profiles_user_idTousers: {
          select: { full_name: true, mobile: true, email: true },
        },
        specialties: { select: { name: true } },
      },
      orderBy: { created_at: 'asc' },
    });

    if (pendingDoctors.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No pending doctor verifications at this time.',
        pendingCount: 0,
        overdueCount: 0,
        smsSent: false,
      });
    }

    const overdueDoctors = pendingDoctors.filter(
      (doc) => new Date(doc.updated_at || doc.created_at) < twentyFourHoursAgo
    );

    // Record audit log entries for overdue pending doctor verifications
    for (const doc of overdueDoctors) {
      try {
        await prisma.audit_logs.create({
          data: {
            action: 'bmdc_pending_verification_reminder',
            entity: 'doctor_profiles',
            entity_id: doc.id,
            payload: {
              bmdc_reg_number: doc.bmdc_reg_number,
              doctor_name: doc.users_doctor_profiles_user_idTousers?.full_name,
              pending_since: doc.created_at,
              last_updated: doc.updated_at,
            },
          },
        });
      } catch (auditErr) {
        console.error('Audit log creation failed for pending verification:', auditErr);
      }
    }

    // Send SMS alert to Admin if there are overdue doctor verifications
    let smsSent = false;
    const adminPhone = process.env.ADMIN_ALERT_PHONE || process.env.NEXT_PUBLIC_ADMIN_PHONE;
    if (adminPhone && overdueDoctors.length > 0) {
      try {
        await sendSms(
          adminPhone,
          `Chamberly Alert: ${overdueDoctors.length} doctor profile(s) awaiting BMDC verification for >24h. Please review in Admin Portal.`,
          'SYSTEM_ALERT'
        );
        smsSent = true;
      } catch (smsErr) {
        console.error('Failed to send admin verification reminder SMS:', smsErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Found ${pendingDoctors.length} pending doctor profile(s) (${overdueDoctors.length} overdue >24h).`,
      pendingCount: pendingDoctors.length,
      overdueCount: overdueDoctors.length,
      smsSent,
      pendingDoctors: pendingDoctors.map((doc) => ({
        id: doc.id,
        name: doc.users_doctor_profiles_user_idTousers?.full_name,
        bmdc: doc.bmdc_reg_number,
        specialty: doc.specialties?.name,
        submittedAt: doc.created_at,
        isOverdue: new Date(doc.updated_at || doc.created_at) < twentyFourHoursAgo,
      })),
    });
  } catch (error) {
    console.error('BMDC reminder cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
