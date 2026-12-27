import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function logAudit(
  action: string,
  entity: string,
  entity_id: string,
  payload?: any
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    let userId = null;
    
    if (token) {
      const decoded = await verifyUserSession(token);
      if (decoded && decoded.userId) {
        userId = decoded.userId;
      }
    }

    await prisma.audit_logs.create({
      data: {
        user_id: userId,
        action,
        entity,
        entity_id,
        payload: payload ? JSON.parse(JSON.stringify(payload)) : null
      }
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
