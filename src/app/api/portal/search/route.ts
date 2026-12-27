import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query')?.trim().toLowerCase() || '';
    const district = searchParams.get('district');
    const specialty = searchParams.get('specialty');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const whereClause: any = {
      verification_status: 'approved',
      deleted_at: null,
      subscriptions: {
        status: 'active',
      },
      users_doctor_profiles_user_idTousers: {
        is_active: true,
      },
    };

    if (specialty) {
      whereClause.specialties = { name: { equals: specialty, mode: 'insensitive' } };
    }

    if (query) {
      whereClause.OR = [
        { users_doctor_profiles_user_idTousers: { full_name: { contains: query, mode: 'insensitive' } } },
        { users_doctor_profiles_user_idTousers: { email: { contains: query, mode: 'insensitive' } } },
        { bmdc_reg_number: { contains: query, mode: 'insensitive' } },
        { degrees: { contains: query, mode: 'insensitive' } },
      ];
    }

    if (district) {
      whereClause.chambers = {
        some: {
          city: { contains: district, mode: 'insensitive' },
        },
      };
    }

    const [total, profiles] = await Promise.all([
      prisma.doctor_profiles.count({ where: whereClause }),
      prisma.doctor_profiles.findMany({
        where: whereClause,
        include: {
          users_doctor_profiles_user_idTousers: true,
          specialties: true,
          chambers: {
            take: 1,
            orderBy: { created_at: 'asc' },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
    ]);

    const mappedDoctors = profiles.map((p) => {
      const user = p.users_doctor_profiles_user_idTousers;
      const chamber = p.chambers.length > 0 ? p.chambers[0] : null;

      const fullNameEn = user.full_name;
      const fullNameBn = p.full_name_bn || user.full_name;

      return {
        userId: p.user_id,
        slug: user.id,
        doctorCode: p.bmdc_reg_number,
        fullNameEn,
        fullNameBn,
        specialty: p.specialties?.name || 'General',
        experience: p.experience_years ?? null,
        education: p.degrees,
        about: p.bio,
        photoUrl: p.photo_url || null,
        bmdcVerified: p.verification_status === 'approved',
        rating: 5.0,
        reviewsCount: 0,
        planType: 'solo',
        chamber: chamber
          ? {
              id: chamber.id,
              nameEn: chamber.name,
              nameBn: chamber.name,
              addressEn: chamber.address,
              addressBn: chamber.address,
              firstVisitFee: chamber.consultation_fee ? Number(chamber.consultation_fee) : 0,
              followUpFee: chamber.followup_fee ? Number(chamber.followup_fee) : 0,
            }
          : null,
      };
    });

    return NextResponse.json({
      doctors: mappedDoctors,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Portal search API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
