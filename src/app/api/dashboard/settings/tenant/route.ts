import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const defaultSettings = {
  queue_token_prefix: '',
  invoice_prefix: 'INV',
  timezone: 'Asia/Dhaka',
  date_format: 'YYYY-MM-DD',
  queue_refresh_rate: 5,
};

// GET: Retrieve tenant settings from system_configs
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const key = `tenant_settings_${payload.userId}`;
    const config = await prisma.system_configs.findUnique({
      where: { key },
    });

    const stored = (config?.value && typeof config.value === 'object') ? (config.value as any) : {};

    const settings = {
      tenant_id: payload.userId,
      queue_token_prefix: stored.queue_token_prefix ?? stored.queueTokenPrefix ?? defaultSettings.queue_token_prefix,
      invoice_prefix: stored.invoice_prefix ?? stored.invoicePrefix ?? defaultSettings.invoice_prefix,
      timezone: stored.timezone ?? defaultSettings.timezone,
      date_format: stored.date_format ?? stored.dateFormat ?? defaultSettings.date_format,
      queue_refresh_rate: stored.queue_refresh_rate ?? stored.queueRefreshRate ?? defaultSettings.queue_refresh_rate,
    };

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('GET tenant settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH: Update tenant settings in system_configs
export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    const hasAccess = payload && payload.role === 'doctor';
    if (!hasAccess) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const queue_token_prefix = (body.queue_token_prefix ?? body.queueTokenPrefix ?? '').toString().trim();
    const invoice_prefix = (body.invoice_prefix ?? body.invoicePrefix ?? 'INV').toString().trim();
    const timezone = (body.timezone ?? 'Asia/Dhaka').toString().trim();
    const date_format = (body.date_format ?? body.dateFormat ?? 'YYYY-MM-DD').toString().trim();
    const queue_refresh_rate = body.queue_refresh_rate !== undefined ? parseInt(body.queue_refresh_rate, 10) : (body.queueRefreshRate !== undefined ? parseInt(body.queueRefreshRate, 10) : 5);

    const settings = {
      tenant_id: payload.userId,
      queue_token_prefix,
      invoice_prefix,
      timezone,
      date_format,
      queue_refresh_rate,
    };

    const key = `tenant_settings_${payload.userId}`;

    await prisma.system_configs.upsert({
      where: { key },
      create: { key, value: settings },
      update: { value: settings },
    });

    return NextResponse.json({
      message: 'Settings updated successfully.',
      settings,
    });
  } catch (error) {
    console.error('PATCH tenant settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


