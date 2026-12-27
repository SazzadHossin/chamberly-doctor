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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name_en, age, gender, relation } = body;

    const cleanNameEn = name_en?.trim() || '';

    if (!cleanNameEn) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const parsedAge = age ? parseInt(String(age).trim(), 10) : null;

    // Create a new patient profile for the dependent
    const newProfile = await prisma.patient_profiles.create({
      data: {
        full_name: cleanNameEn,
        mobile: '', // Dependent might not have a mobile number
        age_at_registration: parsedAge,
        gender: gender || 'other',
        is_walk_in: false,
        created_by_user_id: payload.userId,
      }
    });

    // Link the new profile to the primary user via patient_dependents
    const familyMember = await prisma.patient_dependents.create({
      data: {
        primary_user_id: payload.userId,
        dependent_patient_profile_id: newProfile.id,
        relationship: relation || 'other',
      }
    });

    return NextResponse.json({ success: true, familyMember });
  } catch (error) {
    console.error('Create family member error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
