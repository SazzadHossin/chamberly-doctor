import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'assistant') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    // Fetch the first doctor the assistant is assigned to
    const permission = await rlsPrisma.assistant_permissions.findFirst({
      where: { assistant_user_id: payload.userId },
      select: { doctor_id: true }
    });

    return NextResponse.json({ assistant: permission });
  } catch (error) {
    console.error('GET assistant me error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
