import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDhakaDateBoundaries } from '@/lib/date-utils';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = searchParams.get('tenant_id');

    if (!tenantId) {
      return NextResponse.json({ error: 'Missing tenant_id' }, { status: 400 });
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId);

    // 1. Resolve Doctor Profile
    let doctorProfile: any = null;

    if (isUuid) {
      doctorProfile = await prisma.doctor_profiles.findFirst({
        where: {
          OR: [
            { id: tenantId },
            { user_id: tenantId },
          ],
        },
        include: {
          users_doctor_profiles_user_idTousers: {
            select: { full_name: true },
          },
          chambers: {
            where: { deleted_at: null },
          },
        },
      });

      // Also check if tenantId is a specific chamber ID
      if (!doctorProfile) {
        const chamber = await prisma.chambers.findUnique({
          where: { id: tenantId },
          include: {
            doctor_profiles: {
              include: {
                users_doctor_profiles_user_idTousers: {
                  select: { full_name: true },
                },
                chambers: {
                  where: { deleted_at: null },
                },
              },
            },
          },
        });
        if (chamber) {
          doctorProfile = {
            ...chamber.doctor_profiles,
            chambers: [chamber],
          };
        }
      }
    } else {
      // Lookup by BMDC registration number
      doctorProfile = await prisma.doctor_profiles.findFirst({
        where: { bmdc_reg_number: tenantId },
        include: {
          users_doctor_profiles_user_idTousers: {
            select: { full_name: true },
          },
          chambers: {
            where: { deleted_at: null },
          },
        },
      });
    }

    if (!doctorProfile) {
      return NextResponse.json({ success: true, data: [] });
    }

    const { todayStart, todayEnd } = getDhakaDateBoundaries();
    const doctorName = doctorProfile.full_name_bn || doctorProfile.users_doctor_profiles_user_idTousers?.full_name || 'Specialist Doctor';
    const chambers = doctorProfile.chambers || [];

    const displayData: any[] = [];

    for (const chamber of chambers) {
      const activeTokens = await prisma.queue_tokens.findMany({
        where: {
          doctor_id: doctorProfile.id,
          chamber_id: chamber.id,
          date: {
            gte: todayStart,
            lte: todayEnd,
          },
          status: {
            in: ['in_chamber', 'waiting'],
          },
        },
        orderBy: {
          queue_sequence: 'asc',
        },
      });

      const inChamberToken = activeTokens.find((t) => t.status === 'in_chamber');
      const waitingTokens = activeTokens.filter((t) => t.status === 'waiting');

      const isCalling = Boolean(inChamberToken);
      const displayToken = inChamberToken ? inChamberToken.token_number : null;

      displayData.push({
        doctor_id: `${doctorProfile.id}-${chamber.id}`,
        doctor_name: doctorName.startsWith('Dr.') ? doctorName : `Dr. ${doctorName}`,
        chamber_name: chamber.name,
        display_token: displayToken,
        status: isCalling ? 'calling' : (waitingTokens.length > 0 ? 'waiting' : 'idle'),
        display_status_text: isCalling
          ? 'Calling / In Chamber'
          : waitingTokens.length > 0
          ? 'Next Patient Ready'
          : 'Chamber Open',
        total_waiting: waitingTokens.length,
      });
    }

    return NextResponse.json({
      success: true,
      data: displayData,
    });
  } catch (error: any) {
    console.error('Display API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
