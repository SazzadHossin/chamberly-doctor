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
      return NextResponse.json({ investigations: [] });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const investigations = await rlsPrisma.investigations.findMany({
      where: {
        name: { contains: q, mode: 'insensitive' },
      },
      take: 20,
      orderBy: { name: 'asc' },
    });

    // Map to frontend expected format
    return NextResponse.json({
      investigations: investigations.map(i => ({
        id: i.id,
        name_en: i.name,
        name_bn: i.name,
      }))
    });
  } catch (error) {
    console.error('Investigations search API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
