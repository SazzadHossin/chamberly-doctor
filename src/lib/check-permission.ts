import type { TokenPayload } from './auth';
import { prisma } from './prisma';

export interface AssistantPermissions {
  can_manage_queue: boolean;
  can_manage_appointments: boolean;
  can_collect_billing: boolean;
  can_view_reports: boolean;
  can_edit_chamber: boolean;
  can_manage_support: boolean;
}

export const DEFAULT_ASSISTANT_PERMISSIONS: AssistantPermissions = {
  can_manage_queue: true,
  can_manage_appointments: true,
  can_collect_billing: true,
  can_view_reports: false,
  can_edit_chamber: false,
  can_manage_support: false,
};

export interface StaffPermissions {
  can_manage_doctors: boolean;
  can_manage_billing: boolean;
  can_view_tickets: boolean;
  can_view_medicines: boolean;
  can_view_diagnoses: boolean;
  can_view_investigations: boolean;
  can_view_complaints: boolean;
  can_view_patients: boolean;
}

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  can_manage_doctors: false,
  can_manage_billing: false,
  can_view_tickets: false,
  can_view_medicines: false,
  can_view_diagnoses: false,
  can_view_investigations: false,
  can_view_complaints: false,
  can_view_patients: false,
};

/**
 * Check if a support staff member (or admin) has a specific staff permission.
 */
export async function checkStaffPermission(
  user: { role?: string; userId?: string; roles?: string[] },
  permission: keyof StaffPermissions
): Promise<boolean> {
  const role = user.role || (user.roles && user.roles[0]);
  if (role === 'admin') return true;
  if (role !== 'support_staff' || !user.userId) return false;

  const staffPerm = await prisma.staff_permissions.findUnique({
    where: { staff_user_id: user.userId },
  });
  if (!staffPerm) return false;
  return Boolean(staffPerm[permission]);
}

/**
 * Check if an assistant (or doctor) has a specific assistant permission.
 */
export async function checkAssistantPermission(
  user: { role?: string; userId?: string; roles?: string[] },
  permission: keyof AssistantPermissions,
  chamberId?: string
): Promise<boolean> {
  const role = user.role || (user.roles && user.roles[0]);
  if (role === 'doctor' || role === 'admin') return true;
  if (role !== 'assistant' || !user.userId) return false;

  const where: any = { assistant_user_id: user.userId };
  if (chamberId) {
    where.chamber_id = chamberId;
  }

  const assistantPerm = await prisma.assistant_permissions.findFirst({
    where,
  });
  if (!assistantPerm) return false;
  return assistantPerm[permission] ?? DEFAULT_ASSISTANT_PERMISSIONS[permission];
}

/**
 * Check if the authenticated user has a specific permission by querying the database in real-time.
 */
export async function hasPermissionDb(
  userId: string,
  roleOrRoles: any,
  permission: keyof AssistantPermissions
): Promise<boolean> {
  let role = typeof roleOrRoles === 'string' ? roleOrRoles : (Array.isArray(roleOrRoles) ? roleOrRoles[0] : '');

  if (!role && userId) {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    role = user?.role || '';
  }

  // Super Admin & Doctor have full rights for practice management
  if (role === 'admin' || role === 'doctor') return true;

  // Assistants: check stored permissions
  if (role === 'assistant') {
    const assistantPerms = await prisma.assistant_permissions.findFirst({
      where: { assistant_user_id: userId },
    });
    if (!assistantPerms) return false;
    return assistantPerms[permission] ?? DEFAULT_ASSISTANT_PERMISSIONS[permission];
  }

  return false;
}

/**
 * Check if user is a doctor or assistant (i.e., a practice staff member).
 */
export function isPracticeStaff(payload: TokenPayload): boolean {
  const role = typeof payload.role === 'string' ? payload.role : (Array.isArray((payload as any).roles) ? (payload as any).roles[0] : '');
  return role === 'doctor' || role === 'assistant';
}

/**
 * Resource-level Guard: Checks if a user has permission to manage a specific doctor's resource.
 * e.g., A doctor can only manage their own chamber/appointments.
 * Super Admin or Support Staff can manage any doctor resource.
 */
export async function canManageDoctorResource(user: TokenPayload, targetDoctorId: string): Promise<boolean> {
  let role = typeof user.role === 'string' ? user.role : (Array.isArray((user as any).roles) ? (user as any).roles[0] : '');

  if (!role && user.userId) {
    const dbUser = await prisma.users.findUnique({
      where: { id: user.userId },
      select: { role: true },
    });
    role = dbUser?.role || '';
  }

  if (role === 'admin' || role === 'support_staff') {
    return true;
  }

  if (role === 'doctor') {
    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: user.userId },
      select: { id: true },
    });
    return docProfile?.id === targetDoctorId;
  }

  if (role === 'assistant') {
    const permission = await prisma.assistant_permissions.findFirst({
      where: {
        assistant_user_id: user.userId,
        doctor_id: targetDoctorId,
      },
    });
    return !!permission;
  }

  return false;
}

/**
 * Helper to get all allowed chamber IDs for an assistant under a specific doctor.
 */
export async function getAssistantAllowedChambers(
  assistantUserId: string,
  doctorId?: string
): Promise<string[]> {
  const where: any = { assistant_user_id: assistantUserId };
  if (doctorId) {
    where.doctor_id = doctorId;
  }
  const perms = await prisma.assistant_permissions.findMany({
    where,
    select: { chamber_id: true },
  });
  return perms.map((p) => p.chamber_id);
}

/**
 * Check if a user (doctor or assistant) has permission to manage a specific chamber.
 */
export async function canManageChamber(
  user: TokenPayload,
  chamberId: string
): Promise<boolean> {
  let role = typeof user.role === 'string' ? user.role : (Array.isArray((user as any).roles) ? (user as any).roles[0] : '');
  if (!role && user.userId) {
    const dbUser = await prisma.users.findUnique({
      where: { id: user.userId },
      select: { role: true },
    });
    role = dbUser?.role || '';
  }

  if (role === 'admin' || role === 'support_staff') return true;

  if (role === 'doctor') {
    const docProfile = await prisma.doctor_profiles.findUnique({
      where: { user_id: user.userId },
      select: { id: true },
    });
    if (!docProfile) return false;
    const chamber = await prisma.chambers.findFirst({
      where: { id: chamberId, doctor_id: docProfile.id, deleted_at: null },
      select: { id: true },
    });
    return !!chamber;
  }

  if (role === 'assistant') {
    const perm = await prisma.assistant_permissions.findFirst({
      where: {
        assistant_user_id: user.userId,
        chamber_id: chamberId,
      },
      select: { id: true },
    });
    return !!perm;
  }

  return false;
}

