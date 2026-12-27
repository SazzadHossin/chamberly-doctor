import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from './prisma';

// JWT_SECRET is loaded inside the functions to prevent Edge/Node initialization crashes.

import { user_role } from '@prisma/client';

export interface TokenPayload {
  userId: string;
  email: string | null;
  phone: string | null;
  role: user_role | string; // Changed from roles array to single role string
  tenantId: string | null; // Keep for backward compatibility if needed, though replaced by chamber_id contextually
  doctorId?: string; // doctor_profiles.id for doctor / assistant
  patientProfileId?: string; // patient_profiles.id for patient
  isOnboarded?: boolean;
  hasCompletedSetup?: boolean;
  name?: string | null;
}

/**
 * Hash a plain text password
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Compare plain text password with hashed password
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a JWT token
 */
export function generateToken(payload: TokenPayload, expiresIn: string | number = '15m'): string {
  const secret = process.env.JWT_SECRET || 'fallback_secret_only_for_dev';
  return jwt.sign(payload, secret, {
    expiresIn,
    jwtid: crypto.randomUUID(),
  } as jwt.SignOptions);
}

/**
 * Verify a JWT token
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const secret = process.env.JWT_SECRET || 'fallback_secret_only_for_dev';
    return jwt.verify(token, secret) as unknown as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Verify a JWT token and validate that the user exists in the database.
 * Returns the decoded payload (with real-time database roles updated) or null.
 */
export async function verifyUserSession(token: string): Promise<TokenPayload | null> {
  const payload = verifyToken(token);
  if (!payload) return null;

  try {
    const user = await prisma.users.findUnique({
      where: { id: payload.userId },
    });
    
    if (!user || !user.is_active) return null;

    let doctorId = payload.doctorId;
    let patientProfileId = payload.patientProfileId;

    // Resolve legacy or missing profile IDs from trusted database relations
    if (user.role === 'doctor') {
      if (!doctorId || doctorId === user.id) {
        const docProfile = await prisma.doctor_profiles.findFirst({
          where: { user_id: user.id },
          select: { id: true, verification_status: true },
        });
        if (docProfile) {
          doctorId = docProfile.id;
        } else {
          // Fail-closed: Never retain user.id as doctorId
          doctorId = undefined;
        }
      }
    } else if (user.role === 'assistant') {
      if (!doctorId) {
        const asstPerm = await prisma.assistant_permissions.findFirst({
          where: { assistant_user_id: user.id },
          select: { doctor_id: true },
        });
        if (asstPerm) {
          doctorId = asstPerm.doctor_id;
        } else {
          doctorId = undefined;
        }
      }
    } else if (user.role === 'patient') {
      if (!patientProfileId || patientProfileId === user.id) {
        const patProfile = await prisma.patient_profiles.findFirst({
          where: { user_id: user.id },
          select: { id: true },
        });
        if (patProfile) {
          patientProfileId = patProfile.id;
        } else {
          patientProfileId = undefined;
        }
      }
    }

    return {
      ...payload,
      role: user.role, // Reflect actual DB role
      name: user.full_name,
      phone: user.mobile,
      email: user.email,
      doctorId: doctorId || undefined,
      patientProfileId: patientProfileId || undefined,
    };
  } catch (error) {
    console.error('Error verifying user session against DB:', error);
    return null;
  }
}

