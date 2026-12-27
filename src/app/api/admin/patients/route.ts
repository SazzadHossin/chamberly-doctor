import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_view_patients) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to view patient records' },
          { status: 403 }
        );
      }
    }

    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const search = url.searchParams.get('search') || '';
    const skip = (page - 1) * limit;

    let whereClause: any = {};

    if (search.trim()) {
      const normalizedPhone = normalizePhone(search.trim());
      whereClause = {
        OR: [
          { full_name: { contains: search, mode: 'insensitive' } },
          // If it's a valid phone number, search exactly, otherwise search substring
          normalizedPhone 
            ? { mobile: normalizedPhone } 
            : { mobile: { contains: search } }
        ]
      };
    }

    const [total, patients] = await Promise.all([
      prisma.patient_profiles.count({ where: whereClause }),
      prisma.patient_profiles.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      })
    ]);

    // Calculate metadata
    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      patients,
      metadata: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage,
        hasPrevPage
      }
    });
  } catch (error) {
    console.error('Fetch patients API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
