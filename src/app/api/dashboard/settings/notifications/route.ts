import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const defaultPrefs = {
  appointment_booked: true,
  appointment_cancelled: true,
  appointment_rescheduled: true,
  payment_received: true,
  system_alerts: true,
};

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const key = `notif_prefs_${payload.userId}`;
    const config = await prisma.system_configs.findUnique({
      where: { key },
    });

    const preferences = config?.value && typeof config.value === 'object'
      ? { ...defaultPrefs, ...(config.value as Record<string, boolean>) }
      : defaultPrefs;

    return NextResponse.json({ preferences });
  } catch (error) {
    console.error('GET notification preferences error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { preferences } = body;

    if (!preferences || typeof preferences !== 'object') {
      return NextResponse.json({ error: 'Invalid preferences object' }, { status: 400 });
    }

    const key = `notif_prefs_${payload.userId}`;

    await prisma.system_configs.upsert({
      where: { key },
      create: { key, value: preferences },
      update: { value: preferences },
    });

    return NextResponse.json({ message: 'Preferences updated successfully', preferences });
  } catch (error) {
    console.error('PATCH notification preferences error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


