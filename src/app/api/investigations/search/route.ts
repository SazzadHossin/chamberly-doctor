import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  if (!q || q.length < 1) {
    return NextResponse.json({ results: [] });
  }

  const query = q.toLowerCase();
  
  try {
    const results = await prisma.investigations.findMany({
      where: {
        name: { contains: query, mode: 'insensitive' }
      },
      take: 20,
      orderBy: { name: 'asc' }
    });

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Investigation Search API Error:', error);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}
