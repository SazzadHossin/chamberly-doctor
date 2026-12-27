import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    const profile = await prisma.patient_profiles.findFirst({
      where: { 
        user_id: payload.userId,
      },
      include: {
        users_patient_profiles_user_idTousers: {
          select: {
            email: true,
            mobile: true,
          },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    // Fetch family members (dependents)
    const dependents = await prisma.patient_dependents.findMany({
      where: { primary_user_id: payload.userId },
      include: {
        patient_profiles: true,
      },
      orderBy: { created_at: 'asc' },
    });

    const family_members = dependents.map(d => ({
      id: d.id,
      patient_profile_id: d.dependent_patient_profile_id,
      name: d.patient_profiles.full_name,
      age: d.patient_profiles.age_at_registration,
      gender: d.patient_profiles.gender,
      relationship: d.relationship,
    }));

    return NextResponse.json({
      profile: {
        name: profile.full_name,
        age: profile.age_at_registration,
        gender: profile.gender,
        address: profile.address,
        email: profile.users_patient_profiles_user_idTousers?.email,
        phone: profile.users_patient_profiles_user_idTousers?.mobile,
        family_members: family_members,
      },
    });
  } catch (error) {
    console.error('Fetch patient profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      response.cookies.delete('token');
      return response;
    }

    const body = await request.json();
    const { name, age, gender, address } = body;

    const cleanName = name?.trim() || '';

    if (!cleanName) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const parsedAge = age ? parseInt(String(age).trim(), 10) : null;

    // Need to find existing profile to update by id
    const existing = await prisma.patient_profiles.findFirst({
      where: { user_id: payload.userId }
    });

    if (!existing) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const updated = await prisma.patient_profiles.update({
      where: { id: existing.id },
      data: {
        full_name: cleanName,
        age_at_registration: parsedAge,
        gender: (gender || 'other').toLowerCase(), // fallback to 'other' if invalid
        address: address ? address.trim() : null,
      },
    });

    // Also update the users table so session / verifyUserSession gets the fresh name
    await prisma.users.update({
      where: { id: payload.userId },
      data: { full_name: cleanName },
    });

    return NextResponse.json({
      message: 'Profile updated successfully',
      profile: updated,
    });
  } catch (error) {
    console.error('Update patient profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

