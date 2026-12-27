import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rlsPrisma = getPrismaWithRls(payload);

    let effectiveDoctorProfileId: string | null = null;
    if (payload.role === 'doctor') {
      const doc = await prisma.doctor_profiles.findUnique({
        where: { user_id: payload.userId },
        select: { id: true },
      });
      effectiveDoctorProfileId = doc?.id || null;
    } else if (payload.role === 'assistant') {
      const assistant = await rlsPrisma.assistant_permissions.findFirst({
        where: { assistant_user_id: payload.userId },
        select: { doctor_id: true },
      });
      if (assistant) {
        effectiveDoctorProfileId = assistant.doctor_id;
      }
    }

    if (effectiveDoctorProfileId) {
      const subGuard = await requireActiveSubscription(effectiveDoctorProfileId);
      if (subGuard) return subGuard;
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || '';
    
    // We cap the results at 50 to prevent huge payloads for autocomplete
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const where: any = {};
    if (query.trim().length > 0) {
      where.OR = [
        { brand_name: { contains: query, mode: 'insensitive' } },
        { generic_name: { contains: query, mode: 'insensitive' } }
      ];
    }

    const medicines = await rlsPrisma.drug_database.findMany({
      where,
      take: Math.min(limit, 100),
      orderBy: { brand_name: 'asc' },
    });

    return NextResponse.json({
      medicines: medicines.map((med) => ({
        id: med.id,
        brand_name: med.brand_name,
        generic_name: med.generic_name,
        manufacturer: med.manufacturer,
        strength: med.strength,
        dosage_form: med.form,
      })),
    });
  } catch (error) {
    console.error('Medicines list API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
