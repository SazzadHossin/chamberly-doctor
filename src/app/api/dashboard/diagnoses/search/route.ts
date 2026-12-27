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
      return NextResponse.json({ diagnoses: [] });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const diagnoses = await rlsPrisma.diagnoses.findMany({
      where: {
        name: { contains: q, mode: 'insensitive' },
      },
      take: 20,
      orderBy: { name: 'asc' },
    });

    // Map to frontend expected format if necessary, though name_en/name_bn is what the UI might expect.
    // Given the new schema only has `name`, we map it to both.
    return NextResponse.json({
      diagnoses: diagnoses.map(d => ({
        id: d.id,
        name_en: d.name,
        name_bn: d.name,
        icd10_code: d.icd10_code,
      }))
    });
  } catch (error) {
    console.error('Diagnoses search API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
