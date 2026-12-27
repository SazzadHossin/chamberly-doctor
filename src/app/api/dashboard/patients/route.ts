export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { prisma } from '@/lib/prisma';
import { canManageDoctorResource } from '@/lib/check-permission';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const searchQuery = searchParams.get('search') || '';
    const requestedDoctorId = searchParams.get('doctorId');

    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Context resolution: Determine the effective doctorId based on role
    let effectiveDoctorId: string | null = null;
    
    if (payload.role === 'assistant') {
      if (requestedDoctorId) {
        effectiveDoctorId = requestedDoctorId;
      } else {
        const assistant = await prisma.assistant_permissions.findFirst({
          where: { assistant_user_id: payload.userId },
          select: { doctor_id: true, can_manage_appointments: true },
        });
        if (!assistant || !assistant.can_manage_appointments) {
          return NextResponse.json({ error: 'Forbidden: Insufficient permissions to access patients' }, { status: 403 });
        }
        effectiveDoctorId = assistant?.doctor_id || null;
      }
    } else if (payload.role === 'doctor') {
      const docProfile = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      effectiveDoctorId = requestedDoctorId || docProfile?.id || null;
    }

    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor context missing' }, { status: 400 });
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    // Security guard
    const canManageResource = await canManageDoctorResource(payload, effectiveDoctorId);
    if (!canManageResource) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const skip = (page - 1) * limit;
    const rlsPrisma = getPrismaWithRls(payload);

    let allowedChambers: string[] = [];
    if (payload.role === 'assistant') {
      const { getAssistantAllowedChambers } = await import('@/lib/check-permission');
      allowedChambers = await getAssistantAllowedChambers(payload.userId, effectiveDoctorId);
      if (allowedChambers.length === 0) {
        return NextResponse.json({
          patients: [],
          pagination: { total: 0, page, limit, totalPages: 0 },
        });
      }
    }

    // Assistants only see patients connected to their assigned chambers.
    // Doctors see patients across all their chambers.
    const where: any = payload.role === 'assistant'
      ? {
          OR: [
            {
              appointments: {
                some: {
                  chamber_id: { in: allowedChambers },
                },
              },
            },
            {
              created_at_chamber_id: { in: allowedChambers },
            },
          ],
        }
      : {
          OR: [
            {
              appointments: {
                some: {
                  doctor_id: effectiveDoctorId,
                },
              },
            },
            {
              chambers: {
                doctor_id: effectiveDoctorId,
              },
            },
          ],
        };

    if (searchQuery.trim()) {
      where.AND = [
        {
          OR: [
            { full_name: { contains: searchQuery, mode: 'insensitive' } },
            { mobile: { contains: searchQuery } },
            { users_patient_profiles_user_idTousers: { is: { email: { contains: searchQuery, mode: 'insensitive' } } } }
          ]
        }
      ];
    }

    const appointmentFilter: any = {
      doctor_id: effectiveDoctorId,
    };
    if (payload.role === 'assistant') {
      appointmentFilter.chamber_id = { in: allowedChambers };
    }

    const [patients, total] = await Promise.all([
      prisma.patient_profiles.findMany({
        where,
        include: {
          users_patient_profiles_user_idTousers: {
            select: { mobile: true, email: true },
          },
          _count: {
            select: {
              appointments: {
                where: appointmentFilter,
              }
            }
          },
          appointments: {
            where: appointmentFilter,
            orderBy: { appointment_date: 'desc' },
            take: 1,
            select: { appointment_date: true }
          }
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      prisma.patient_profiles.count({ where }),
    ]);

    return NextResponse.json({
      patients: patients.map((p) => ({
        id: p.id,
        nameEn: p.full_name,
        nameBn: p.full_name,
        age: p.age_at_registration,
        gender: p.gender,
        phone: p.users_patient_profiles_user_idTousers?.mobile || p.mobile,
        email: p.users_patient_profiles_user_idTousers?.email,
        totalVisits: p._count.appointments,
        lastVisit: p.appointments[0]?.appointment_date || null,
        joinedAt: p.created_at,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Patients list API error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal server error' }, { status: 500 });
  }
}

