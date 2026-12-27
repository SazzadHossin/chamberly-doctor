import { NextResponse } from 'next/server';

export async function GET() {
  // Complaint table is not present in V1 schema
  return NextResponse.json({ results: [] });
}
