import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Validate role
    if (payload.role !== 'doctor' && payload.role !== 'assistant') {
      return NextResponse.json({ error: 'Forbidden: Access denied' }, { status: 403 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    let doctorId: string | null = null;
    const whereClause: any = {};

    if (payload.role === 'assistant') {
      const assistant = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true, can_manage_appointments: true },
      });
      if (!assistant || !assistant.can_manage_appointments) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view prescriptions' }, { status: 403 });
      }
      doctorId = assistant.doctor_id || '';
      const { getAssistantAllowedChambers } = await import('@/lib/check-permission');
      const allowedChambers = await getAssistantAllowedChambers(payload.userId, doctorId);
      if (allowedChambers.length === 0) {
        return NextResponse.json({ prescriptions: [] });
      }
      whereClause.chamber_id = { in: allowedChambers };
    } else if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true }
      });
      if (!docProfile) {
        return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
      }
      doctorId = docProfile.id;
    }

    if (!doctorId) {
      return NextResponse.json({ error: 'Doctor context missing' }, { status: 400 });
    }

    const subGuard = await requireActiveSubscription(doctorId);
    if (subGuard) return subGuard;

    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patient_id');

    // If patientId is provided, filter by it. RLS handles tenant/doctor scoping.
    if (patientId) {
      whereClause.patient_id = patientId;
    }

    const prescriptions = await rlsPrisma.prescriptions.findMany({
      where: whereClause,
      include: {
        appointments: {
          select: {
            appointment_date: true,
            chambers: {
              select: { name: true }
            },
            patient_profiles: {
              select: { full_name: true }
            }
          }
        }
      },
      orderBy: {
        created_at: 'desc',
      },
      take: patientId ? 10 : 50, // Limit to 10 for a specific patient, 50 for the global history view
    });

    const mappedPrescriptions = prescriptions.map((rx: any) => {
      return {
        id: rx.id,
        appointment_id: rx.appointment_id,
        patient_id: rx.patient_id,
        created_at: rx.created_at,
        patient: rx.appointments?.patient_profiles ? {
           name_en: rx.appointments.patient_profiles.full_name,
           name_bn: null
        } : undefined,
        appointment: rx.appointments ? {
           slot_time: rx.appointments.appointment_date,
           chamber: rx.appointments.chambers ? {
              name_en: rx.appointments.chambers.name,
              name_bn: rx.appointments.chambers.name
           } : null
        } : null,
        items: Array.isArray(rx.medicines) ? rx.medicines : [],
        investigations: Array.isArray(rx.investigations) ? rx.investigations : []
      };
    });

    return NextResponse.json({
      prescriptions: mappedPrescriptions
    });

  } catch (error) {
    console.error('Prescription history API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
