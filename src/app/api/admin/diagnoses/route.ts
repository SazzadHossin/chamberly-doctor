export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { checkStaffPermission } from '@/lib/check-permission';
const diagnosisSchema = z.object({
  name: z.string().min(1),
  icd10_code: z.string().optional(),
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

    if (!(await checkStaffPermission(payload, 'can_view_diagnoses'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view diagnoses' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const search = searchParams.get('search') || '';
    const limit = 20;
    const skip = (page - 1) * limit;

    const where = search ? {
      name: { contains: search, mode: 'insensitive' as const }
    } : {};

    const [total, diagnoses] = await Promise.all([
      prisma.diagnoses.count({ where }),
      prisma.diagnoses.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' }
      })
    ]);

    const formattedDiagnoses = diagnoses.map(d => ({
      id: d.id,
      name_en: d.name, // UI expects name_en
      icd10: d.icd10_code,
      status: 'active'
    }));

    return NextResponse.json({
      diagnoses: formattedDiagnoses,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching diagnoses:', error);
    return NextResponse.json({ error: 'Failed to fetch diagnoses' }, { status: 500 });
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

    if (!(await checkStaffPermission(payload, 'can_view_diagnoses'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage diagnoses' }, { status: 403 });
    }

    const body = await request.json();
    const data = diagnosisSchema.parse(body);

    const diagnosis = await prisma.diagnoses.create({
      data: {
        name: data.name,
        icd10_code: data.icd10_code || null,
      }
    });

    await logAudit('add_diagnoses', 'Diagnosis', diagnosis.id, { name: ('name_en' in data ? data.name_en : ('brand_name' in data ? data.brand_name : ('name' in data ? data.name : ''))) });
    return NextResponse.json({ success: true, diagnosis });
  } catch (error) {
    console.error('Error creating diagnosis:', error);
    return NextResponse.json({ error: 'Failed to create diagnosis' }, { status: 500 });
  }
}


