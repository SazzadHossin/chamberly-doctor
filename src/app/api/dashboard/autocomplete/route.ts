import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    
    const user = await verifyUserSession(token);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const q = searchParams.get('q') || '';

    if (!q || q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const limit = 10;
    let results: any[] = [];

    switch (type) {
      case 'drug':
        results = await prisma.drug_database.findMany({
          where: {
            OR: [
              { brand_name: { contains: q, mode: 'insensitive' } },
              { generic_name: { contains: q, mode: 'insensitive' } },
            ],
            status: 'active',
          },
          take: limit,
          select: { id: true, brand_name: true, generic_name: true, strength: true, form: true, manufacturer: true },
        });
        break;
      
      case 'diagnosis':
        results = await prisma.diagnoses.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          take: limit,
          select: { id: true, name: true },
        });
        break;

      case 'symptom':
        results = await prisma.symptoms.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          take: limit,
          select: { id: true, name: true },
        });
        break;

      case 'investigation':
        results = await prisma.investigations.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          take: limit,
          select: { id: true, name: true },
        });
        break;

      default:
        return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    return NextResponse.json({ results });
  } catch (error: any) {
    console.error('Autocomplete error:', error);
    return NextResponse.json({ error: 'Failed to fetch suggestions' }, { status: 500 });
  }
}
