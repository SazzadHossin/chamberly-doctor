import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const isLimited = await isRateLimited(ip, 'auth_register_doctor', 5, 300);
    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again after 5 minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const {
      fullName,
      specialtyId,
      specialty, // From frontend text input
      degrees,
      phone,
      email,
      password, // Kept for API contract
      bmdcCertificate,
      nidDocument,
    } = body;

    const rawBmdc = (body.bmdcRegNumber || body.bmdcNumber || '').trim();

    // We removed strictly requiring documents here to adapt to V1 schema, but keeping some required fields.
    if (!fullName || !rawBmdc || (!specialtyId && !specialty) || !phone || !password) {
      return NextResponse.json(
        { error: 'Required fields: fullName, bmdcRegNumber (or bmdcNumber), specialty(Id), phone, password.' },
        { status: 400 }
      );
    }

    const rawPhone = phone.trim();
    const cleanPhone = normalizePhone(phone) ?? rawPhone;
    const cleanEmail = email ? email.trim().toLowerCase() : null;
    const cleanBmdc = rawBmdc;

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

    // Check if BMDC already exists
    const existingBmdc = await prisma.doctor_profiles.findFirst({
      where: { bmdc_reg_number: cleanBmdc },
    });

    if (existingBmdc) {
      return NextResponse.json(
        { error: 'A doctor with this BMDC Registration Number already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Resolve or create specialty
    let finalSpecialtyId = specialtyId;
    if (!finalSpecialtyId && specialty) {
      let sp = await prisma.specialties.findFirst({
        where: { name: { equals: specialty, mode: 'insensitive' } }
      });
      if (!sp) {
        sp = await prisma.specialties.create({ data: { name: specialty } });
      }
      finalSpecialtyId = sp.id;
    }

    // Process files: support both direct URLs (from /api/upload) and base64 payloads
    let bmdcUrl = typeof body.bmdcUrl === 'string' && body.bmdcUrl.trim() ? body.bmdcUrl.trim() : null;
    let nidUrl = typeof body.nidUrl === 'string' && body.nidUrl.trim() ? body.nidUrl.trim() : null;

    const fs = await import('fs/promises');
    const path = await import('path');
    const crypto = await import('crypto');

    const saveBase64File = async (fileObj: any, prefix: string) => {
      if (!fileObj || !fileObj.data) return null;
      try {
        const base64Data = fileObj.data.split(';base64,').pop();
        if (!base64Data) return null;
        
        let ext = '.png';
        if (fileObj.data.startsWith('data:application/pdf')) ext = '.pdf';
        else if (fileObj.data.startsWith('data:image/jpeg')) ext = '.jpg';
        
        const fileName = `${prefix}_${crypto.randomUUID()}${ext}`;
        // Store verification documents in private secure storage
        const uploadDir = path.join(process.cwd(), 'storage', 'secure_uploads');
        
        await fs.mkdir(uploadDir, { recursive: true });
        const filePath = path.join(uploadDir, fileName);
        await fs.writeFile(filePath, base64Data, { encoding: 'base64' });
        
        return `/api/files/${fileName}`;
      } catch (err) {
        console.error('File save error:', err);
        return null;
      }
    };

    if (!bmdcUrl && bmdcCertificate) {
      bmdcUrl = await saveBase64File(bmdcCertificate, 'bmdc');
    }
    if (!nidUrl && nidDocument) {
      nidUrl = await saveBase64File(nidDocument, 'nid');
    }

    // Create user and doctor profile in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.users.create({
        data: {
          mobile: cleanPhone,
          email: cleanEmail,
          password_hash: passwordHash,
          full_name: fullName.trim(),
          role: 'doctor',
          is_active: true,
          doctor_profiles_doctor_profiles_user_idTousers: {
            create: {
              bmdc_reg_number: cleanBmdc,
              specialty_id: finalSpecialtyId,
              degrees: degrees || 'MBBS', // Fallback to MBBS if not provided
              bmdc_url: bmdcUrl,
              nid_url: nidUrl,
            },
          },
        },
        include: {
          doctor_profiles_doctor_profiles_user_idTousers: true,
        },
      });

      const docProfile = newUser.doctor_profiles_doctor_profiles_user_idTousers;

      // Provision initial chamber if provided in registration (e.g. from /claim)
      if (docProfile && body.chamberName && typeof body.chamberName === 'string' && body.chamberName.trim()) {
        const chamberName = body.chamberName.trim();
        const chamberAddress = (body.chamberAddress && typeof body.chamberAddress === 'string')
          ? body.chamberAddress.trim()
          : 'Dhaka';

        await tx.chambers.create({
          data: {
            doctor_id: docProfile.id,
            name: chamberName,
            address: chamberAddress || 'Dhaka',
            city: 'Dhaka',
            phone: cleanPhone,
            consultation_fee: 1000,
            followup_fee: 500,
          },
        });
      }

      return newUser;
    });

    const { password_hash, ...userWithoutPassword } = user;

    return NextResponse.json(
      {
        message: 'Doctor registration submitted successfully. Pending Admin verification.',
        user: userWithoutPassword,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Register Doctor API Error]:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
