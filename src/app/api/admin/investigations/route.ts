export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { checkStaffPermission } from '@/lib/check-permission';
const investigationSchema = z.object({
  name_en: z.string().min(1),
  name_bn: z.string().optional(),
  category: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!(await checkStaffPermission(payload, 'can_view_investigations'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view investigations' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const search = searchParams.get('search') || '';
    const limit = 20;
    const skip = (page - 1) * limit;

    const where = search ? {
      name: { contains: search, mode: 'insensitive' as const }
    } : {};

    const [total, investigations] = await Promise.all([
      prisma.investigations.count({ where }),
      prisma.investigations.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' }
      })
    ]);

    const formattedInvestigations = investigations.map(i => ({
      id: i.id,
      name_en: i.name,
      name_bn: '',
      category: 'General',
      status: 'active'
    }));

    return NextResponse.json({
      investigations: formattedInvestigations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching investigations:', error);
    return NextResponse.json({ error: 'Failed to fetch investigations' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!(await checkStaffPermission(payload, 'can_view_investigations'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage investigations' }, { status: 403 });
    }

    const body = await request.json();
    const data = investigationSchema.parse(body);

    const investigation = await prisma.investigations.create({
      data: {
        name: data.name_en
      }
    });

    await logAudit('add_investigations', 'Investigation', investigation.id, { name: data.name_en });
    return NextResponse.json({ success: true, investigation });
  } catch (error) {
    console.error('Error creating investigation:', error);
    return NextResponse.json({ error: 'Failed to create investigation' }, { status: 500 });
  }
}


