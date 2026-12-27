import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// Helper to ensure file URLs are valid and accessible via the secure /api/files route
function normalizeFileUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;

  // External absolute URLs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // Already canonical API route
  if (trimmed.startsWith('/api/files/')) {
    return trimmed;
  }

  // Legacy /uploads/ path -> map to /api/files/
  if (trimmed.startsWith('/uploads/')) {
    const filename = trimmed.replace('/uploads/', '');
    return `/api/files/${filename}`;
  }

  // Relative or standalone filename
  const basename = trimmed.split('/').pop()?.split('\\').pop() || trimmed;
  return `/api/files/${basename}`;
}

// ─── GET: List all doctor verification records with documents ───────────────
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!(payload?.role === 'admin' || payload?.role === 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_manage_doctors) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to view or manage doctor verifications' },
          { status: 403 }
        );
      }
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get('status');

    const whereClause: any = {
      deleted_at: null,
    };

    if (statusFilter && statusFilter !== 'all') {
      whereClause.verification_status = statusFilter;
    } else if (!statusFilter) {
      // Default to pending if not specified, keeping existing workflow
      whereClause.verification_status = 'pending';
    }

    const doctorProfiles = await prisma.doctor_profiles.findMany({
      where: whereClause,
      include: {
        users_doctor_profiles_user_idTousers: {
          select: {
            email: true,
            mobile: true,
            full_name: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({
      verifications: doctorProfiles.map((v) => {
        const documents: Array<{
          id: string;
          type: string;
          fileUrl: string;
          fileName: string;
          createdAt: string;
        }> = [];

        const bmdcNormalized = normalizeFileUrl(v.bmdc_url);
        if (bmdcNormalized) {
          const fileName = bmdcNormalized.split('/').pop() || 'bmdc_certificate';
          documents.push({
            id: 'bmdc',
            type: 'BMDC Certificate',
            fileUrl: bmdcNormalized,
            fileName: fileName,
            createdAt: v.created_at.toISOString(),
          });
        }

        const nidNormalized = normalizeFileUrl(v.nid_url);
        if (nidNormalized) {
          const fileName = nidNormalized.split('/').pop() || 'nid_document';
          documents.push({
            id: 'nid',
            type: 'NID Document',
            fileUrl: nidNormalized,
            fileName: fileName,
            createdAt: v.created_at.toISOString(),
          });
        }

        return {
          id: v.id,
          doctorId: v.user_id,
          status: v.verification_status,     // pending, approved, rejected
          createdAt: v.created_at.toISOString(),
          documents: documents,
          doctor: {
            fullNameEn: v.users_doctor_profiles_user_idTousers.full_name,
            email: v.users_doctor_profiles_user_idTousers.email,
            phone: v.users_doctor_profiles_user_idTousers.mobile,
            bmdcNumber: v.bmdc_reg_number,
            education: v.degrees,
            specialtyId: v.specialty_id,
            documents: documents, // Included on doctor for full backward & forward compatibility
          }
        };
      }),
    });
  } catch (error) {
    console.error('Admin verifications GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── POST: Approve or reject verification ──────────────────────────────────
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!(payload?.role === 'admin' || payload?.role === 'support_staff')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (payload.role === 'support_staff') {
      const staffPerm = await prisma.staff_permissions.findUnique({
        where: { staff_user_id: payload.userId },
      });
      if (!staffPerm || !staffPerm.can_manage_doctors) {
        return NextResponse.json(
          { error: 'Forbidden: Insufficient permissions to manage doctor verifications' },
          { status: 403 }
        );
      }
    }

    const body = await request.json();
    const { verificationId, status, reason } = body;

    if (!verificationId || !status) {
      return NextResponse.json({ error: 'verificationId and status are required' }, { status: 400 });
    }

    const validStatuses = ['approved', 'rejected', 'request_more_info'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status value' }, { status: 400 });
    }

    // In V1, verificationId should ideally be the doctor_profiles ID.
    const profile = await prisma.doctor_profiles.findUnique({
      where: { id: verificationId },
      include: {
        users_doctor_profiles_user_idTousers: { select: { email: true, full_name: true } }
      }
    });

    if (!profile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const newStatus = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending';

    const result = await prisma.$transaction(async (tx) => {
      if (status === 'rejected') {
        // Hard delete the fake/rejected doctor
        const tenantId = profile.user_id;
        await tx.audit_logs.deleteMany({ where: { entity: 'doctor', entity_id: tenantId } });
        await tx.audit_logs.deleteMany({ where: { user_id: tenantId } });
        await tx.patient_dependents.deleteMany({ where: { primary_user_id: tenantId } });
        await tx.patient_profiles.deleteMany({ where: { created_by_user_id: tenantId } });
        await tx.subscriptions.deleteMany({ where: { doctor_id: profile.id } });
        await tx.consultation_billings.deleteMany({ where: { doctor_id: profile.id } });
        await tx.doctor_leaves.deleteMany({ where: { doctor_id: profile.id } });
        await tx.appointments.deleteMany({ where: { doctor_id: profile.id } });
        await tx.doctor_schedules.deleteMany({ where: { doctor_id: profile.id } });
        await tx.chambers.deleteMany({ where: { doctor_id: profile.id } });
        await tx.support_tickets.deleteMany({ where: { user_id: tenantId } });
        await tx.doctor_profiles.delete({ where: { id: verificationId } });
        await tx.users.delete({ where: { id: tenantId } });
        return { verification_status: 'rejected' };
      }

      // 1. Update verification record for approved/pending
      const updatedV = await tx.doctor_profiles.update({
        where: { id: verificationId },
        data: {
          verification_status: newStatus as any,
          verified_at: status === 'approved' ? new Date() : null,
          verified_by_admin_id: payload.userId,
        },
      });

      // Activate user account upon approval
      if (status === 'approved') {
        await tx.users.update({
          where: { id: profile.user_id },
          data: { is_active: true },
        });
      }

      // 2. Create Support Ticket if there is a reason for request_more_info
      if (reason && status === 'request_more_info') {
        await tx.support_tickets.create({
          data: {
            user_id: profile.user_id,
            subject: 'Verification Info Requested',
            message: reason,
            status: 'open'
          }
        });
      }

      // 3. Create Subscription (trial based on LaunchOffer config) if approved and none exists
      if (status === 'approved') {
        const existingSub = await tx.subscriptions.findFirst({
          where: { doctor_id: profile.id }, // ID of the doctor_profile
        });
        if (!existingSub) {
          const plan = await tx.subscription_plans.findFirst({
            where: { code: 'solo_basic' }
          }) || await tx.subscription_plans.findFirst();
          
          if (plan) {
            const trialDays = 30; // default to 30 days
            const trialStart = new Date();
            const trialEnd = new Date(trialStart.getTime() + trialDays * 24 * 60 * 60 * 1000);
            await tx.subscriptions.create({
              data: {
                doctor_id: profile.id, // Fixed: use profile.id instead of profile.user_id
                plan_id: plan.id,
                status: 'active',
                current_period_start: trialStart,
                current_period_end: trialEnd,
              },
            });
          }
        }
      }

      return updatedV;
    });

    // Send Email Notification
    if ((status === 'approved' || status === 'rejected') && profile.users_doctor_profiles_user_idTousers?.email) {
      const email = profile.users_doctor_profiles_user_idTousers.email;
      const name = profile.users_doctor_profiles_user_idTousers.full_name;
      
      let subject = '';
      let emailHtml = '';

      if (status === 'approved') {
        subject = 'Your Chamberly Doctor Account has been Approved!';
        emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 10px; overflow: hidden;">
            <div style="background-color: #6366f1; padding: 20px; text-align: center;">
              <h2 style="color: white; margin: 0;">Account Approved!</h2>
            </div>
            <div style="padding: 30px; background-color: #f8fafc; color: #334155;">
              <p style="font-size: 16px;">Dear <strong>Dr. ${name}</strong>,</p>
              <p style="font-size: 16px; line-height: 1.5;">Congratulations! Your Chamberly Doctor profile and documents have been successfully verified and approved.</p>
              <p style="font-size: 16px; line-height: 1.5;">Your account is now fully active. You can log in to your dashboard to start managing your appointments, patients, and chambers.</p>
              
              <div style="text-align: center; margin-top: 30px; margin-bottom: 20px;">
                <a href="https://chamberly.com/login" style="background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">Log in to Dashboard</a>
              </div>
              <p style="font-size: 14px; color: #64748b; margin-top: 30px;">If you have any questions or need assistance, feel free to contact our support team.</p>
            </div>
            <div style="background-color: #f1f5f9; padding: 15px; text-align: center; color: #94a3b8; font-size: 12px;">
              &copy; ${new Date().getFullYear()} Chamberly. All rights reserved.
            </div>
          </div>
        `;
      } else if (status === 'rejected') {
        subject = 'Update on your Chamberly Doctor Account Verification';
        emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 10px; overflow: hidden;">
            <div style="background-color: #ef4444; padding: 20px; text-align: center;">
              <h2 style="color: white; margin: 0;">Verification Update</h2>
            </div>
            <div style="padding: 30px; background-color: #f8fafc; color: #334155;">
              <p style="font-size: 16px;">Dear <strong>Dr. ${name}</strong>,</p>
              <p style="font-size: 16px; line-height: 1.5;">Thank you for your interest in Chamberly. We have reviewed your profile and documents, but unfortunately, we are unable to approve your account at this time.</p>
              ${reason ? `<p style="font-size: 16px; line-height: 1.5; padding: 15px; background-color: #fee2e2; border-left: 4px solid #ef4444; color: #991b1b;"><strong>Admin Feedback:</strong><br/>${reason}</p>` : ''}
              <p style="font-size: 16px; line-height: 1.5;">If you believe this is a mistake or if you need further clarification, please check your support tickets in the dashboard or contact our support team.</p>
            </div>
            <div style="background-color: #f1f5f9; padding: 15px; text-align: center; color: #94a3b8; font-size: 12px;">
              &copy; ${new Date().getFullYear()} Chamberly. All rights reserved.
            </div>
          </div>
        `;
      }

      try {
        const { sendEmail } = await import('@/lib/email');
        await sendEmail({
          to: email,
          subject: subject,
          html: emailHtml,
        });
      } catch (err) {
        console.error('Failed to send verification email:', err);
      }
    }

    return NextResponse.json({
      message: 'Verification processed successfully',
      status: result.verification_status,
    });
  } catch (error) {
    console.error('Admin verification POST process error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
