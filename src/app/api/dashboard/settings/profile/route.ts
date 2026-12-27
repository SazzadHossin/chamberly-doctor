import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrismaWithRls } from '@/lib/prisma-rls';
import { prisma, pgPool } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

// ─── GET: Fetch doctor profile details ─────────────────────────────────────
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    const rlsPrisma = getPrismaWithRls(payload);

    const doctorProfile = await rlsPrisma.doctor_profiles.findFirst({
      where: { user_id: payload.userId, deleted_at: null },
      include: {
        users_doctor_profiles_user_idTousers: {
          select: {
            email: true,
            mobile: true,
            full_name: true,
          },
        },
        specialties: true,
      },
    });

    const userOnly = await rlsPrisma.users.findUnique({
      where: { id: payload.userId },
      select: { email: true, mobile: true, full_name: true }
    });

    if (!doctorProfile && !userOnly) {
      // Return an empty default profile so the frontend allows creating one
      return NextResponse.json({
        profile: {
          fullNameEn: '',
          fullNameBn: '',
          specialty: '',
          specialtyId: '',
          bmdcNumber: '',
          education: '',
          about: '',
          experience: null,
          photoUrl: '',
          consultationLanguages: [],
          email: '',
          phone: '',
        },
      });
    }

    return NextResponse.json({
      profile: {
        fullNameEn: doctorProfile?.users_doctor_profiles_user_idTousers?.full_name || userOnly?.full_name || '',
        fullNameBn: doctorProfile?.full_name_bn || '',
        specialty: doctorProfile?.specialties?.name || '',
        specialtyId: doctorProfile?.specialty_id || '',
        bmdcNumber: doctorProfile?.bmdc_reg_number || '',
        education: doctorProfile?.degrees || '',
        about: doctorProfile?.bio || '',
        experience: doctorProfile?.experience_years ?? null,
        photoUrl: doctorProfile?.photo_url || '',
        consultationLanguages: doctorProfile?.consultation_languages || [],
        email: doctorProfile?.users_doctor_profiles_user_idTousers?.email || userOnly?.email || '',
        phone: doctorProfile?.users_doctor_profiles_user_idTousers?.mobile || userOnly?.mobile || '',
      },
    });
  } catch (error) {
    console.error('Settings profile GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── PATCH: Update doctor profile details ──────────────────────────────────
export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'doctor') {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    const body = await request.json();
    const {
      fullNameEn,
      fullNameBn,
      specialtyId,
      experience,
      education,
      about,
      photoUrl,
      consultationLanguages,
      email,
      phone,
      bmdcNumber,
    } = body;

    if (fullNameEn !== undefined && !fullNameEn.trim()) {
      return NextResponse.json({ error: 'Name cannot be empty' }, { status: 400 });
    }
    if (!specialtyId || !specialtyId.trim()) {
      return NextResponse.json({ error: 'Specialty is required' }, { status: 400 });
    }
    if (!bmdcNumber || !bmdcNumber.trim()) {
      return NextResponse.json({ error: 'BMDC Registration Number is required' }, { status: 400 });
    }

    const rlsPrisma = getPrismaWithRls(payload);

    // Check for duplicate phone
    if (phone !== undefined && phone.trim()) {
      const existingUser = await rlsPrisma.users.findFirst({
        where: { mobile: phone.trim(), id: { not: payload.userId } }
      });
      if (existingUser) return NextResponse.json({ error: 'Phone number already in use' }, { status: 400 });
    }
    // Check for duplicate email
    if (email !== undefined && email.trim()) {
      const existingUser = await rlsPrisma.users.findFirst({
        where: { email: email.trim(), id: { not: payload.userId } }
      });
      if (existingUser) return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
    }

    // Get current user data to detect what actually changed
    const currentUser = await rlsPrisma.users.findUnique({
      where: { id: payload.userId }
    });

    const newFullNameEn = fullNameEn !== undefined && fullNameEn.trim() !== currentUser?.full_name ? fullNameEn.trim() : undefined;
    const newEmail = email !== undefined && email.trim() !== currentUser?.email ? email.trim() : undefined;
    const newPhone = phone !== undefined && phone.trim() !== currentUser?.mobile ? phone.trim() : undefined;

    // ── Step 1: Update users table via raw SQL on a dedicated pg connection ──
    // This allows us to set app.allow_mobile_change = 'true' in the same
    // connection/transaction as the UPDATE, bypassing the trigger restriction.
    if (newFullNameEn !== undefined || newEmail !== undefined || newPhone !== undefined) {
      const pool = pgPool;
      if (!pool) throw new Error('Database pool not available');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Set RLS context
        await client.query(
          `SELECT set_config('app.current_user_id', $1, true),
                  set_config('app.current_user_role', $2, true),
                  set_config('app.allow_mobile_change', 'true', true),
                  set_config('app.allow_password_change', 'false', true)`,
          [payload.userId, payload.role]
        );

        // Build dynamic UPDATE
        const setClauses: string[] = [];
        const values: string[] = [];
        let idx = 1;

        if (newFullNameEn !== undefined) {
          setClauses.push(`full_name = $${idx++}`);
          values.push(newFullNameEn);
        }
        if (newEmail !== undefined) {
          setClauses.push(`email = $${idx++}`);
          values.push(newEmail);
        }
        if (newPhone !== undefined) {
          setClauses.push(`mobile = $${idx++}`);
          values.push(newPhone);
        }

        values.push(payload.userId);
        await client.query(
          `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${idx}`,
          values
        );

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    // ── Step 2: Upsert doctor_profiles — use find then create/update to avoid
    //    Prisma v7 issues with nested relations in upsert create block ──
    const existingProfile = await rlsPrisma.doctor_profiles.findFirst({
      where: { user_id: payload.userId, deleted_at: null },
    });

    let updatedProfile;
    if (existingProfile) {
      updatedProfile = await rlsPrisma.doctor_profiles.update({
        where: { id: existingProfile.id },
        data: {
          ...(specialtyId !== undefined && { specialty_id: specialtyId || null }),
          ...(bmdcNumber !== undefined && { bmdc_reg_number: bmdcNumber.trim() || null }),
          ...(education !== undefined && { degrees: education.trim() || null }),
          ...(about !== undefined && { bio: about.trim() || null }),
          ...(photoUrl !== undefined && { photo_url: photoUrl.trim() || null }),
          ...(experience !== undefined && { experience_years: experience === null || experience === '' ? null : Number(experience) }),
          ...(fullNameBn !== undefined && { full_name_bn: fullNameBn.trim() || null }),
          ...(consultationLanguages !== undefined && { consultation_languages: consultationLanguages }),
        },
        include: {
          users_doctor_profiles_user_idTousers: {
            select: { full_name: true, email: true, mobile: true }
          },
          specialties: true,
        }
      });
    } else {
      updatedProfile = await rlsPrisma.doctor_profiles.create({
        data: {
          user_id: payload.userId,
          specialty_id: specialtyId.trim(),
          bmdc_reg_number: bmdcNumber.trim(),
          degrees: education?.trim() || '',
          bio: about?.trim() || null,
          photo_url: photoUrl?.trim() || null,
          experience_years: experience === null || experience === '' ? null : Number(experience),
          full_name_bn: fullNameBn?.trim() || null,
          consultation_languages: consultationLanguages || [],
        },
        include: {
          users_doctor_profiles_user_idTousers: {
            select: { full_name: true, email: true, mobile: true }
          },
          specialties: true,
        }
      });
    }


    const updatedUser = updatedProfile.users_doctor_profiles_user_idTousers;

    const bmdcChanged = bmdcNumber !== undefined && bmdcNumber.trim() !== (existingProfile?.bmdc_reg_number || '');
    const degreesChanged = education !== undefined && education.trim() !== (existingProfile?.degrees || '');
    const reverificationRequired = Boolean(existingProfile && (bmdcChanged || degreesChanged));

    return NextResponse.json({
      message: reverificationRequired
        ? 'Profile updated. Since BMDC registration or medical degrees were changed, account verification status is pending administrator re-verification.'
        : 'Profile updated successfully',
      reverificationRequired,
      verificationStatus: updatedProfile.verification_status,
      profile: {
        fullNameEn: updatedUser?.full_name || '',
        fullNameBn: updatedProfile.full_name_bn || '',
        specialty: updatedProfile.specialties?.name || '',
        specialtyId: updatedProfile.specialty_id,
        bmdcNumber: updatedProfile.bmdc_reg_number,
        education: updatedProfile.degrees || '',
        about: updatedProfile.bio || '',
        experience: updatedProfile.experience_years,
        photoUrl: updatedProfile.photo_url || '',
        consultationLanguages: updatedProfile.consultation_languages,
        email: updatedUser?.email || '',
        phone: updatedUser?.mobile || '',
      },
    });
  } catch (error: any) {
    console.error('Settings profile PATCH error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
