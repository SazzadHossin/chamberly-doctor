import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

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
    const { name, age, gender, relationship } = body;

    if (!name || !relationship) {
      return NextResponse.json({ error: 'Name and relationship are required' }, { status: 400 });
    }

    const parsedAge = age ? parseInt(String(age).trim(), 10) : null;

    // We need to fetch the primary user's mobile to satisfy the schema if required
    const primaryUser = await prisma.users.findUnique({
      where: { id: payload.userId },
      select: { mobile: true },
    });

    // First create a new patient profile for the dependent
    const newProfile = await prisma.patient_profiles.create({
      data: {
        full_name: name.trim(),
        age_at_registration: parsedAge,
        gender: (gender || 'other').toLowerCase(),
        mobile: primaryUser?.mobile || '', 
        created_by_user_id: payload.userId,
      },
    });

    // Now link them as a dependent
    const dependent = await prisma.patient_dependents.create({
      data: {
        primary_user_id: payload.userId,
        dependent_patient_profile_id: newProfile.id,
        relationship: relationship.trim(),
      },
    });

    return NextResponse.json({
      message: 'Family member added successfully',
      family_member: {
        id: dependent.id,
        patient_profile_id: dependent.dependent_patient_profile_id,
        name: newProfile.full_name,
        age: newProfile.age_at_registration,
        gender: newProfile.gender,
        relationship: dependent.relationship,
      },
    });

  } catch (error) {
    console.error('Add family member error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyUserSession(token);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    // Verify it belongs to the user
    const dependent = await prisma.patient_dependents.findUnique({
      where: { id },
    });

    if (!dependent || dependent.primary_user_id !== payload.userId) {
      return NextResponse.json({ error: 'Not found or unauthorized' }, { status: 404 });
    }

    // Delete the dependent link
    await prisma.patient_dependents.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'Family member removed' });

  } catch (error) {
    console.error('Delete family member error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
