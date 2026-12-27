import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const query = q.toLowerCase();

  try {
    const results = await prisma.drug_database.findMany({
      where: {
        OR: [
          { brand_name: { contains: query, mode: 'insensitive' } },
          { generic_name: { contains: query, mode: 'insensitive' } },
        ],
        status: 'active'
      },
      take: 20,
      orderBy: { brand_name: 'asc' }
    });

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Medicine Search API Error:', error);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}
