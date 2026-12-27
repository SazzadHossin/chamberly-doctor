import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch list of all specialties ─────────────────────────────────────
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const specialtiesList = await rlsPrisma.specialties.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({
      specialties: specialtiesList,
    });
  } catch (error) {
    console.error('Settings specialties GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
