import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import Papa from 'papaparse';
import { logAudit } from '@/lib/auditLogger';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const text = await file.text();
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    
    if (parsed.errors.length > 0) {
      return NextResponse.json({ error: 'Invalid CSV format' }, { status: 400 });
    }

    const data = parsed.data as any[];
    
    // Support multiple common CSV column headers
    const validData = data
      .filter(row => row.brand_name || row.Brand || row.brand)
      .map(row => ({
        brand_name: row.brand_name || row.Brand || row.brand || 'Unknown',
        generic_name: row.generic_name || row.Generic || row.generic || '',
        form: row.dosage_form || row.Form || row.form || '',
        strength: row.strength || row.Strength || row.strength || '',
        manufacturer: row.manufacturer || row.Company || row.manufacturer || '',
        status: 'active'
      }));

    if (validData.length === 0) {
      return NextResponse.json({ error: 'No valid rows found in CSV' }, { status: 400 });
    }

    // Insert in chunks of 5000 to prevent P2000 errors or timeouts
    const chunks = [];
    for (let i = 0; i < validData.length; i += 5000) {
      chunks.push(validData.slice(i, i + 5000));
    }

    let inserted = 0;
    for (const chunk of chunks) {
      await prisma.drug_database.createMany({
        data: chunk,
        skipDuplicates: true,
      });
      inserted += chunk.length;
    }

    await logAudit('upload_medicines_csv', 'Medicine_Batch', '00000000-0000-0000-0000-000000000000', { count: inserted });
    return NextResponse.json({ success: true, count: inserted });
  } catch (error) {
    console.error('Error uploading medicines CSV:', error);
    return NextResponse.json({ error: 'Failed to process CSV' }, { status: 500 });
  }
}
