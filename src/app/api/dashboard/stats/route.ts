import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDhakaDateBoundaries, getDhakaFirstDayOfMonth } from "@/lib/date-utils";
import { getPrismaWithRls } from "@/lib/prisma-rls";
import { verifyUserSession } from "@/lib/auth";
import { requireActiveSubscription } from "@/lib/subscription-guard";
import {
  canManageDoctorResource,
} from "@/lib/check-permission";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedDoctorId = searchParams.get("doctorId");

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);

    // Context resolution: Determine the effective doctorId based on role
    let effectiveDoctorId: string | null = null;
    let userDetails = { nameEn: "", nameBn: "" };
    let doctorDetails = { nameEn: "", nameBn: "" };
    let assistantPerms: any = null;

    let allowedChamberIds: string[] = [];

    if (payload.role === "assistant") {
      const assistantUser = await rlsPrisma.users.findUnique({
        where: { id: payload.userId },
        select: { full_name: true },
      });
      const assistantRows = await rlsPrisma.assistant_permissions.findMany({
        where: { assistant_user_id: payload.userId },
        select: { 
          doctor_id: true,
          chamber_id: true,
          can_manage_queue: true,
          can_manage_appointments: true,
          can_collect_billing: true,
          can_edit_chamber: true,
          can_manage_support: true,
          can_view_reports: true,
        },
      });
      if (assistantRows.length > 0) {
        effectiveDoctorId = requestedDoctorId || assistantRows[0].doctor_id;
        const matchingRows = assistantRows.filter(r => r.doctor_id === effectiveDoctorId);
        allowedChamberIds = matchingRows.map(r => r.chamber_id);

        assistantPerms = {
          can_manage_queue: matchingRows.some(r => r.can_manage_queue),
          can_manage_appointments: matchingRows.some(r => r.can_manage_appointments),
          can_collect_billing: matchingRows.some(r => r.can_collect_billing),
          can_edit_chamber: matchingRows.some(r => r.can_edit_chamber),
          can_manage_support: matchingRows.some(r => r.can_manage_support),
          can_view_reports: matchingRows.some(r => r.can_view_reports),
        };
        
        // Fetch doctor profile
        const docProfile = await rlsPrisma.doctor_profiles.findFirst({
          where: {
            OR: [
              { id: effectiveDoctorId },
              { user_id: effectiveDoctorId },
            ]
          },
          select: {
            full_name_bn: true,
            users_doctor_profiles_user_idTousers: { select: { full_name: true } }
          }
        });
        
        const docNameEn = docProfile?.users_doctor_profiles_user_idTousers?.full_name || "Doctor";
        const docNameBn = docProfile?.full_name_bn || docNameEn;
        doctorDetails = {
          nameEn: docNameEn,
          nameBn: docNameBn,
        };

        const astName = assistantUser?.full_name || payload.name || "Assistant";
        userDetails = {
          nameEn: astName,
          nameBn: astName,
        };
      }
    } else if (payload.role === "doctor") {
      const docProfile = await rlsPrisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { 
          id: true, 
          full_name_bn: true,
          users_doctor_profiles_user_idTousers: { select: { full_name: true } } 
        },
      });
      if (docProfile) {
        effectiveDoctorId = requestedDoctorId || docProfile.id;
        const nameEn = docProfile.users_doctor_profiles_user_idTousers?.full_name || payload.name || "";
        const nameBn = docProfile.full_name_bn || nameEn;
        userDetails = {
          nameEn,
          nameBn,
        };
        doctorDetails = {
          nameEn,
          nameBn,
        };
      }
    }

    if (!effectiveDoctorId) {
      return NextResponse.json({ error: "Doctor context missing" }, { status: 400 });
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId, true);
    if (subGuard) return subGuard;

    // Security guard
    const canManageResource = await canManageDoctorResource(payload, effectiveDoctorId);
    if (!canManageResource) {
      return NextResponse.json(
        { error: "Forbidden: Cannot access stats for this doctor" },
        { status: 403 },
      );
    }

    // Timestamps for Today (Dhaka timezone: UTC+6)
    const now = new Date();
    const { todayStart, todayEnd, timestamptzStart, timestamptzEnd } = getDhakaDateBoundaries(now);

    // Scope filters for assistant
    const isAssistantCaller = payload.role === "assistant";

    // Queries
    const appointmentWhere: any = {
      doctor_id: effectiveDoctorId,
      appointment_date: {
        gte: todayStart,
        lte: todayEnd,
      },
      status: {
        not: 'cancelled'
      },
    };
    if (isAssistantCaller) {
      appointmentWhere.chamber_id = { in: allowedChamberIds };
    }

    const appointmentsToday = await rlsPrisma.appointments.findMany({
      where: appointmentWhere,
      include: {
        patient_profiles: {
          select: {
            full_name: true,
          },
        },
        queue_tokens: {
          select: {
            token_number: true,
            status: true,
          },
        },
        consultation_billings: {
          select: {
            net_amount: true,
            payment_status: true,
          },
        },
      },
      orderBy: [
        { appointment_date: "asc" },
        { serial_number: "asc" }
      ],
    });

    const scheduleWhere: any = { doctor_id: effectiveDoctorId, deleted_at: null };
    if (isAssistantCaller) {
      scheduleWhere.chamber_id = { in: allowedChamberIds };
    }
    const doctorSchedules = await rlsPrisma.doctor_schedules.findMany({
      where: scheduleWhere,
    });

    // Aggregate statistics
    const totalToday = appointmentsToday.length;
    const completedToday = appointmentsToday.filter(
      (a) => a.status === "completed",
    ).length;
    const pendingToday = appointmentsToday.filter(
      (a) => a.status === "scheduled",
    ).length;

    // Today's Payments
    const paymentTodayWhere: any = {
      doctor_id: effectiveDoctorId,
      collected_at: {
        gte: timestamptzStart,
        lte: timestamptzEnd,
      },
      voided_at: null,
    };
    if (isAssistantCaller) {
      paymentTodayWhere.chamber_id = { in: allowedChamberIds };
    }
    const paymentsToday = await rlsPrisma.consultation_billings.findMany({
      where: paymentTodayWhere,
    });

    let revenueToday = paymentsToday.reduce(
      (sum, p) => sum + Number(p.net_amount),
      0,
    );

    // Total stats for the current month in Dhaka timezone
    const firstDayOfMonth = getDhakaFirstDayOfMonth(now);
    const paymentMonthWhere: any = {
      doctor_id: effectiveDoctorId,
      collected_at: {
        gte: firstDayOfMonth,
      },
      voided_at: null,
    };
    if (isAssistantCaller) {
      paymentMonthWhere.chamber_id = { in: allowedChamberIds };
    }
    const paymentsThisMonth = await rlsPrisma.consultation_billings.findMany({
      where: paymentMonthWhere,
    });
    let revenueThisMonth = paymentsThisMonth.reduce(
      (sum, p) => sum + Number(p.net_amount),
      0,
    );

    // Privacy protection for assistants
    if (isAssistantCaller) {
      if (!assistantPerms?.can_collect_billing && !assistantPerms?.can_view_reports) {
        revenueToday = 0;
      }
      if (!assistantPerms?.can_view_reports) {
        revenueThisMonth = 0;
      }
    }

    const apptMonthWhere: any = {
      doctor_id: effectiveDoctorId,
      appointment_date: {
        gte: firstDayOfMonth,
      },
      status: {
        not: 'cancelled',
      },
    };
    if (isAssistantCaller) {
      apptMonthWhere.chamber_id = { in: allowedChamberIds };
    }
    const appointmentsThisMonth = await rlsPrisma.appointments.count({
      where: apptMonthWhere,
    });

    const chamberWhere: any = { doctor_id: effectiveDoctorId, deleted_at: null };
    if (isAssistantCaller) {
      chamberWhere.id = { in: allowedChamberIds };
    }
    const doctorChambers = await rlsPrisma.chambers.findMany({
      where: chamberWhere,
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        phone: true,
      },
    });

    const dayOfWeekToday = now.getDay();
    const firstVisitCount = appointmentsToday.filter((a) => a.visit_type === 'first_visit').length;
    const followUpCount = appointmentsToday.filter((a) => a.visit_type === 'follow_up').length;

    const chambersSummary = doctorChambers.map((c) => {
      const chamberApps = appointmentsToday.filter((a) => a.chamber_id === c.id);
      const schedule = doctorSchedules.find(
        (s) => s.chamber_id === c.id && s.day_of_week === dayOfWeekToday && !s.deleted_at
      );

      let scheduleTime = 'No Schedule Today';
      if (schedule) {
        const startH = schedule.start_time.getUTCHours().toString().padStart(2, '0');
        const startM = schedule.start_time.getUTCMinutes().toString().padStart(2, '0');
        const endH = schedule.end_time.getUTCHours().toString().padStart(2, '0');
        const endM = schedule.end_time.getUTCMinutes().toString().padStart(2, '0');
        scheduleTime = `${startH}:${startM} - ${endH}:${endM}`;
      }

      return {
        id: c.id,
        name: c.name,
        address: c.address,
        city: c.city,
        phone: c.phone,
        scheduleTime,
        isScheduledToday: !!schedule,
        totalToday: chamberApps.length,
        completedToday: chamberApps.filter((a) => a.status === 'completed').length,
        pendingToday: chamberApps.filter((a) => a.status === 'scheduled').length,
      };
    });

    return NextResponse.json({
      user: userDetails,
      today: {
        total: totalToday,
        completed: completedToday,
        pending: pendingToday,
        revenue: revenueToday,
        firstVisitCount,
        followUpCount,
        appointments: appointmentsToday.map((a) => {
          const queueToken = a.queue_tokens;
          const billing = a.consultation_billings;
          
          let finalSlotTime = a.appointment_date.toISOString();
          const dayOfWeek = a.appointment_date.getUTCDay();
          const schedule = doctorSchedules.find(s => s.chamber_id === a.chamber_id && s.day_of_week === dayOfWeek);
          
          if (schedule) {
            const h = schedule.start_time.getUTCHours().toString().padStart(2, '0');
            const m = schedule.start_time.getUTCMinutes().toString().padStart(2, '0');
            const datePart = a.appointment_date.toISOString().split('T')[0];
            finalSlotTime = `${datePart}T${h}:${m}:00`;
          }
          
          return {
            id: a.id,
            patientNameEn: a.patient_profiles?.full_name || null,
            patientNameBn: a.patient_profiles?.full_name || null,
            slotTime: finalSlotTime,
            status: a.status,
            appointmentType: a.visit_type,
            tokenNumber: queueToken?.token_number || a.serial_number,
            tokenStatus: queueToken?.status || null,
            billingAmount: billing ? Number(billing.net_amount) : null,
            billingStatus: billing
              ? billing.payment_status.toLowerCase()
              : null,
          };
        }),
      },
      chambersSummary,
      month: {
        revenue: revenueThisMonth,
        appointments: appointmentsThisMonth,
      },
      doctor: doctorDetails,
      permissions: assistantPerms,
      role: payload.role,
    });
  } catch (error) {
    console.error("Stats API error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown",
      },
      { status: 500 },
    );
  }
}
