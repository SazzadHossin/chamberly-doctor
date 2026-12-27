export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { checkStaffPermission } from '@/lib/check-permission';
const medicineSchema = z.object({
  brand_name: z.string().min(1),
  generic_name: z.string().optional(),
  dosage_form: z.string().optional(),
  strength: z.string().optional(),
  manufacturer: z.string().optional(),
  status: z.string().default('active'),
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

    if (!(await checkStaffPermission(payload, 'can_view_medicines'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to view medicines' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const search = searchParams.get('search') || '';
    const limit = 20;
    const skip = (page - 1) * limit;

    const where = search ? {
      OR: [
        { brand_name: { contains: search, mode: 'insensitive' as const } },
        { generic_name: { contains: search, mode: 'insensitive' as const } }
      ]
    } : {};

    const [total, medicines] = await Promise.all([
      prisma.drug_database.count({ where }),
      prisma.drug_database.findMany({
        where,
        skip,
        take: limit,
        orderBy: { brand_name: 'asc' }
      })
    ]);

    // Format for frontend
    const formattedMedicines = medicines.map(m => ({
      id: m.id,
      brand_name: m.brand_name,
      generic_name: m.generic_name,
      dosage_form: m.form, // Map 'form' from DB to 'dosage_form' for UI
      strength: m.strength,
      manufacturer: m.manufacturer,
      status: m.status
    }));

    return NextResponse.json({
      medicines: formattedMedicines,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching medicines:', error);
    return NextResponse.json({ error: 'Failed to fetch medicines' }, { status: 500 });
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

    if (!(await checkStaffPermission(payload, 'can_view_medicines'))) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to manage medicines' }, { status: 403 });
    }

    const body = await request.json();
    const data = medicineSchema.parse(body);

    const medicine = await prisma.drug_database.create({
      data: {
        brand_name: data.brand_name,
        generic_name: data.generic_name || '',
        form: data.dosage_form || '',
        strength: data.strength || '',
        manufacturer: data.manufacturer || '',
        status: data.status,
      }
    });

    await logAudit('add_medicines', 'Medicine', medicine.id, { name: data.brand_name });
    return NextResponse.json({ success: true, medicine });
  } catch (error) {
    console.error('Error creating medicine:', error);
    return NextResponse.json({ error: 'Failed to create medicine' }, { status: 500 });
  }
}


