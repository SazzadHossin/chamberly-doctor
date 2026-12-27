import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { verifyUserSession, hashPassword } from '@/lib/auth';
import { requireActiveSubscription } from '@/lib/subscription-guard';
import { normalizePhone } from '@/lib/phone';
import { isWithinLimit, UNLIMITED } from '@/lib/plan-limits';
import { autoTranslateName } from '@/lib/translation';

const createAssistantSchema = z.object({
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().min(10, 'Invalid phone number'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  chamberIds: z.array(z.string()).optional(),
  permissions: z.record(z.string(), z.boolean()).optional(),
});

// ─── GET: List assistants under the logged-in doctor ─────────────
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rlsPrisma = getPrismaWithRls(payload);

    const profile = await rlsPrisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true }
    });
    const effectiveDoctorId = profile?.id;
    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    const assistants = await prisma.users.findMany({
      where: {
        role: 'assistant',
        assistant_permissions: {
          some: {
            doctor_id: effectiveDoctorId,
          },
        },
      },
      include: {
        assistant_permissions: {
          where: { doctor_id: effectiveDoctorId },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    // Fetch subscription limits so the UI can show usage
    let maxAssistants = 1;
    const sub = await rlsPrisma.subscriptions.findUnique({
      where: { doctor_id: effectiveDoctorId },
      include: { subscription_plans: true }
    });
    maxAssistants = sub?.subscription_plans?.max_assistants ?? 1;

    return NextResponse.json({
      assistants: assistants.map((a) => {
        const permsList = a.assistant_permissions || [];
        const allowedChambers = permsList.map(p => p.chamber_id);
        const basePerms = permsList[0] || {};
        
        return {
          id: a.id,
          name: a.full_name || a.email || a.mobile || 'Assistant',
          email: a.email,
          phone: a.mobile,
          permissions: {
            can_manage_queue: basePerms.can_manage_queue,
            can_manage_appointments: basePerms.can_manage_appointments,
            can_collect_billing: basePerms.can_collect_billing,
            can_view_reports: basePerms.can_view_reports,
            can_edit_chamber: basePerms.can_edit_chamber,
            can_manage_support: basePerms.can_manage_support,
            allowed_chambers: allowedChambers,
          },
          createdAt: a.created_at.toISOString(),
        };
      }),
      limitInfo: {
        current: assistants.length,
        max: maxAssistants,
        isUnlimited: maxAssistants >= UNLIMITED,
      },
    });
  } catch (error) {
    console.error('List assistants API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── POST: Register a new assistant user ──────────────────────────────────
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rlsPrisma = getPrismaWithRls(payload);

    const docProfile = await rlsPrisma.doctor_profiles.findUnique({
      where: { user_id: payload.userId },
      select: { id: true }
    });
    const effectiveDoctorId = docProfile?.id;
    if (!effectiveDoctorId) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const subGuard = await requireActiveSubscription(effectiveDoctorId);
    if (subGuard) return subGuard;

    const body = await request.json();
    const result = createAssistantSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { email, phone, name, password, chamberIds } = result.data;
    if (!chamberIds || chamberIds.length === 0) {
      return NextResponse.json({ error: 'At least one chamber must be selected.' }, { status: 400 });
    }

    const normalizedPhone = normalizePhone(phone) ?? phone;

    // Enforce subscription assistant limit
    const sub = await prisma.subscriptions.findUnique({
      where: { doctor_id: effectiveDoctorId },
      include: { subscription_plans: true }
    });
    const maxAssistants = sub?.subscription_plans?.max_assistants ?? 1;

    const currentAssistantCount = await prisma.users.count({
      where: {
        role: 'assistant',
        is_active: true,
        assistant_permissions: {
          some: { doctor_id: effectiveDoctorId }
        }
      },
    });

    if (!isWithinLimit(currentAssistantCount, maxAssistants)) {
      return NextResponse.json(
        {
          error: `Assistant limit reached. Your plan allows up to ${maxAssistants >= UNLIMITED ? 'unlimited' : maxAssistants} assistant${maxAssistants === 1 ? '' : 's'}. Please upgrade your subscription.`,
          code: 'ASSISTANT_LIMIT_REACHED',
          limit: maxAssistants,
          current: currentAssistantCount,
        },
        { status: 403 }
      );
    }
    
    // Check if user already exists across the whole system
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          ...(email ? [{ email }] : []),
          { mobile: normalizedPhone },
        ],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email or phone number already exists' },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(password);
    const translatedName = await autoTranslateName(name);

    // Create assistant user inside a transaction
    const newAssistant = await prisma.$transaction(async (tx) => {
      // 1. Create User
      const user = await tx.users.create({
        data: {
          email: email || null,
          mobile: normalizedPhone,
          password_hash: hashedPassword,
          role: 'assistant',
          full_name: translatedName,
        },
      });

      // 2. Create Permissions
      const p = body.permissions || {};
      const permissions = [];
      for (const chamberId of chamberIds) {
        // Verify chamber exists and belongs to doctor
        const chamber = await tx.chambers.findFirst({
          where: { id: chamberId, doctor_id: effectiveDoctorId }
        });
        if (!chamber) continue; // Skip invalid chambers

        const perm = await tx.assistant_permissions.create({
          data: {
            assistant_user_id: user.id,
            doctor_id: effectiveDoctorId,
            chamber_id: chamber.id,
            can_manage_queue: p.can_manage_queue ?? true,
            can_manage_appointments: p.can_manage_appointments ?? true,
            can_collect_billing: p.can_collect_billing ?? true,
            can_view_reports: p.can_view_reports ?? false,
            can_edit_chamber: p.can_edit_chamber ?? false,
            can_manage_support: p.can_manage_support ?? false,
          }
        });
        permissions.push(perm);
      }
      
      if (permissions.length === 0) {
        throw new Error('No valid chambers selected for assistant');
      }

      return { user, permissions };
    });

    return NextResponse.json(
      {
        message: 'Assistant created successfully',
        assistant: {
          id: newAssistant.user.id,
          email: newAssistant.user.email,
          phone: newAssistant.user.mobile,
          permissions: {
            allowed_chambers: newAssistant.permissions.map(p => p.chamber_id)
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create assistant API error:', error);
    const errorMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: `Internal server error: ${errorMsg}` }, { status: 500 });
  }
}

