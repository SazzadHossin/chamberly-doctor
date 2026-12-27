import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { sendSms } from '@/lib/sms';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const keys = [
      'SMS_PROVIDER',
      'BULKSMSBD_API_KEY',
      'BULKSMSBD_SENDER_ID',
      'GREENWEB_API_KEY',
      'GREENWEB_SENDER_ID',
    ];

    const configs = await prisma.system_configs.findMany({
      where: { key: { in: keys } },
    });

    const configMap: Record<string, string> = {};
    configs.forEach((c) => {
      // Prisma returns JSON values, stringifying to avoid type issues
      configMap[c.key] = typeof c.value === 'string' ? c.value : String(c.value);
    });

    const activeProvider = configMap['SMS_PROVIDER'] || 'BULKSMSBD';
    const bulksmsbdApiKey = configMap['BULKSMSBD_API_KEY'] || '';
    const bulksmsbdSenderId = configMap['BULKSMSBD_SENDER_ID'] || '';
    const greenwebApiKey = configMap['GREENWEB_API_KEY'] || '';
    const greenwebSenderId = configMap['GREENWEB_SENDER_ID'] || '';

    // Check if configured
    const isConfigured = activeProvider === 'GREENWEB' 
      ? !!greenwebApiKey 
      : !!bulksmsbdApiKey;

    // Fetch recent 5 logs
    const logs = await prisma.sms_logs.findMany({
      take: 5,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        phone: true,
        message_type: true,
        message_preview: true,
        status: true,
        created_at: true,
        provider_used: true,
      }
    });

    return NextResponse.json({
      activeProvider,
      bulksmsbdApiKey,
      bulksmsbdSenderId,
      greenwebApiKey,
      greenwebSenderId,
      isConfigured,
      logs,
    });
  } catch (error) {
    console.error('[GET /api/admin/sms-settings] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch SMS settings' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === 'test_sms') {
      if (!body.phone) {
        return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
      }
      
      const result = await sendSms(body.phone, 'This is a test SMS from Chamberly Doctor.', 'SYSTEM_ALERT');
      
      if (!result.success) {
        return NextResponse.json({ error: result.error || 'Failed to send test SMS' }, { status: 400 });
      }
      
      return NextResponse.json({ success: true, messageId: result.messageId });
    }

    // Otherwise, save configs
    const {
      activeProvider,
      bulksmsbdApiKey,
      bulksmsbdSenderId,
      greenwebApiKey,
      greenwebSenderId,
    } = body;

    const updates = [
      { key: 'SMS_PROVIDER', value: activeProvider || 'BULKSMSBD' },
      { key: 'BULKSMSBD_API_KEY', value: bulksmsbdApiKey || '' },
      { key: 'BULKSMSBD_SENDER_ID', value: bulksmsbdSenderId || '' },
      { key: 'GREENWEB_API_KEY', value: greenwebApiKey || '' },
      { key: 'GREENWEB_SENDER_ID', value: greenwebSenderId || '' },
    ];

    // Upsert configs
    for (const item of updates) {
      await prisma.system_configs.upsert({
        where: { key: item.key },
        update: { value: item.value },
        create: { key: item.key, value: item.value },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[POST /api/admin/sms-settings] Error:', error);
    return NextResponse.json({ error: 'Failed to update SMS settings' }, { status: 500 });
  }
}
