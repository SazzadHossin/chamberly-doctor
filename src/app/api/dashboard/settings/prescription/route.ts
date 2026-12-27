import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    const user = token ? await verifyUserSession(token) : null;
    
    if (!user || user.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let settings = await prisma.prescription_settings.findUnique({
      where: { doctor_id: user.userId },
    });

    if (!settings) {
      settings = await prisma.prescription_settings.create({
        data: {
          doctor_id: user.userId,
        },
      });
    }

    return NextResponse.json({ settings });
  } catch (error: any) {
    console.error('Prescription settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    const user = token ? await verifyUserSession(token) : null;
    
    if (!user || user.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await req.json();

    const updated = await prisma.prescription_settings.upsert({
      where: { doctor_id: user.userId },
      update: {
        header_left_bn: data.header_left_bn,
        header_right_en: data.header_right_en,
        footer_text: data.footer_text,
        logo_url: data.logo_url,
        watermark_url: data.watermark_url,
        page_margin_top: data.page_margin_top,
        page_margin_bottom: data.page_margin_bottom,
      },
      create: {
        doctor_id: user.userId,
        header_left_bn: data.header_left_bn,
        header_right_en: data.header_right_en,
        footer_text: data.footer_text,
        logo_url: data.logo_url,
        watermark_url: data.watermark_url,
        page_margin_top: data.page_margin_top,
        page_margin_bottom: data.page_margin_bottom,
      }
    });

    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    console.error('Prescription settings save error:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
