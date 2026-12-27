import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'auth_register_patient', 5, 300);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again after 5 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { fullName, phone, email, password, gender } = body;

    if (!fullName || !phone || !password) {
      return NextResponse.json(
        { error: 'Name, phone number, and password are required.' },
        { status: 400 }
      );
    }

    const rawPhone = phone.trim();
    const cleanPhone = normalizePhone(phone) ?? rawPhone;
    const cleanEmail = email ? email.trim().toLowerCase() : null;

    // Check if phone or email already exists
    const orConditions: any[] = [{ mobile: cleanPhone }];
    if (cleanPhone !== rawPhone) {
      orConditions.push({ mobile: rawPhone });
    }
    if (cleanEmail) {
      orConditions.push({ email: cleanEmail });
    }

    const existingUser = await prisma.users.findFirst({
      where: { OR: orConditions },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'A user with this mobile number or email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Create user and profile in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.users.create({
        data: {
          mobile: cleanPhone,
          email: cleanEmail,
          password_hash: passwordHash,
          full_name: fullName.trim(),
          role: 'patient',
          is_active: true,
        },
      });

      const newProfile = await tx.patient_profiles.create({
        data: {
          user_id: newUser.id,
          created_by_user_id: newUser.id,
          full_name: fullName.trim(),
          mobile: cleanPhone,
          gender: gender || 'other',
        }
      });

      return { ...newUser, patient_profiles_patient_profiles_user_idTousers: [newProfile] };
    });

    // Don't send back password hash
    const { password_hash, ...userWithoutPassword } = user;

    return NextResponse.json(
      { message: 'Patient registered successfully', user: userWithoutPassword },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Register Patient Error]:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
