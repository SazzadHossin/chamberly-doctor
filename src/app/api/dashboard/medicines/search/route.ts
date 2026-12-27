import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';

    if (!q || q.length < 2) {
      return NextResponse.json({ medicines: [] });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const medicines = await rlsPrisma.drug_database.findMany({
      where: {
        OR: [
          { brand_name: { contains: q, mode: 'insensitive' } },
          { generic_name: { contains: q, mode: 'insensitive' } },
        ],
        status: 'active',
      },
      take: 20,
      orderBy: { brand_name: 'asc' },
    });

    return NextResponse.json({
      medicines: medicines.map(m => ({
        ...m,
        dosage_form: m.form,
      }))
    });
  } catch (error) {
    console.error('Medicines search API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
