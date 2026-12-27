import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma, pgPool } from '@/lib/prisma';
import { verifyUserSession, hashPassword, verifyPassword } from '@/lib/auth';
import { logAudit } from '@/lib/auditLogger';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || (payload.role !== 'admin' && payload.role !== 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden. Admin privileges required.' }, { status: 403 });
    }

    const body = await request.json();
    const { currentPassword, newPassword, confirmPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: 'Current password and new password are required.' }, { status: 400 });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'New password and confirmation do not match.' }, { status: 400 });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return NextResponse.json({ error: 'New password must be at least 6 characters long.' }, { status: 400 });
    }

    // Fetch user with password_hash
    const user = await prisma.users.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, mobile: true, role: true, password_hash: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'Admin account not found.' }, { status: 404 });
    }

    // Verify current password
    const isCurrentValid = await verifyPassword(currentPassword, user.password_hash);
    if (!isCurrentValid) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // Update password with PostgreSQL trigger bypass safety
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
          [newPasswordHash, payload.userId]
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      await prisma.$transaction(async (tx) => {
        try {
          await tx.$executeRaw`SELECT set_config('app.allow_password_change', 'true', true)`;
        } catch {
          // ignore if setting not present
        }
        await tx.users.update({
          where: { id: payload.userId },
          data: { password_hash: newPasswordHash },
        });
      });
    }

    // Log security event in audit logs
    await logAudit('PASSWORD_CHANGE', 'users', payload.userId, {
      identity: user.email || user.mobile,
      role: user.role,
      action: 'Admin self password update',
    });

    return NextResponse.json({
      success: true,
      message: 'Password changed successfully! Please use your new password for future sign-ins.',
    });
  } catch (error) {
    console.error('[POST /api/admin/profile/password error]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  return POST(request);
}
