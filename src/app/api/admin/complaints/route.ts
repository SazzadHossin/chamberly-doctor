export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { checkStaffPermission } from '@/lib/check-permission';
const complaintSchema = z.object({
  name_en: z.string().min(1),
  name_bn: z.string().optional(),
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

    if (!(await checkStaffPermission(payload, 'can_view_complaints'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view complaints' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const search = searchParams.get('search') || '';
    const limit = 20;
    const skip = (page - 1) * limit;

    const where = search ? {
      name: { contains: search, mode: 'insensitive' as const }
    } : {};

    const [total, complaints] = await Promise.all([
      prisma.symptoms.count({ where }),
      prisma.symptoms.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' }
      })
    ]);

    const formattedComplaints = complaints.map(c => ({
      id: c.id,
      name_en: c.name,
      name_bn: '',
      status: 'active'
    }));

    return NextResponse.json({
      complaints: formattedComplaints,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching complaints:', error);
    return NextResponse.json({ error: 'Failed to fetch complaints' }, { status: 500 });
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

    if (!(await checkStaffPermission(payload, 'can_view_complaints'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage complaints' }, { status: 403 });
    }

    const body = await request.json();
    const data = complaintSchema.parse(body);

    const complaint = await prisma.symptoms.create({
      data: {
        name: data.name_en
      }
    });

    await logAudit('add_complaints', 'Complaint', complaint.id, { name: data.name_en });
    return NextResponse.json({ success: true, complaint });
  } catch (error) {
    console.error('Error creating complaint:', error);
    return NextResponse.json({ error: 'Failed to create complaint' }, { status: 500 });
  }
}


