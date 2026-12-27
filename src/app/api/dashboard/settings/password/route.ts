import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma, pgPool } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';
import bcrypt from 'bcryptjs';

// PATCH: Change password safely bypassing trigger restriction
export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload) {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    const body = await request.json();
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    // Fetch user record using base prisma client
    const user = await prisma.users.findUnique({
      where: { id: payload.userId },
      select: { id: true, password_hash: true },
    });

    if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    // Hash new password
    const newHash = await bcrypt.hash(newPassword, 12);

    // Update password_hash in users table
    if (pgPool) {
      const client = await pgPool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `SELECT set_config('app.current_user_id', $1, true),
                  set_config('app.current_user_role', $2, true),
                  set_config('app.allow_password_change', 'true', true)`,
          [payload.userId, payload.role]
        );
        await client.query(
          `UPDATE users SET password_hash = $1 WHERE id = $2`,
          [newHash, payload.userId]
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      await prisma.$queryRaw`
        SELECT set_config('app.current_user_id', ${payload.userId}, true),
               set_config('app.current_user_role', ${payload.role}, true),
               set_config('app.allow_password_change', 'true', true)
      `;
      await prisma.$executeRaw`
        UPDATE users SET password_hash = ${newHash} WHERE id = ${payload.userId}
      `;
    }

    return NextResponse.json({ message: 'Password updated successfully.' });
  } catch (error: any) {
    console.error('PATCH password change error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return PATCH(request);
}

