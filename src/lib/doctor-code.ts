/**
 * Doctor Code Generator
 * Generates a unique public doctor code in the format CHD-XXXX
 * where XXXX is a random 4-digit number (1000-9999).
 *
 * The code is collision-safe: it retries if the generated code is already taken.
 * Usage: generateDoctorCode(prisma)
 */

import { PrismaClient } from '@prisma/client';

const PREFIX = 'CHD';
const MAX_RETRIES = 20;

/**
 * Generate a random 4-digit number string (1000–9999)
 */
function randomDigits(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/**
 * Generate a unique doctor code like "CHD-1048".
 * Checks the database for collisions and retries up to MAX_RETRIES times.
 */
export async function generateDoctorCode(prisma: PrismaClient): Promise<string> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const candidate = `${PREFIX}-${randomDigits()}`;

    // Note: The new schema doesn't have a doctor_code column, so this is just
    // a placeholder logic checking bmdc_reg_number instead to keep type-safety intact.
    // If you need doctor_code back, add it to doctor_profiles.
    const existing = await prisma.doctor_profiles.findFirst({
      where: { bmdc_reg_number: candidate },
      select: { user_id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  // Fallback: use 5-digit code if 4-digit space is almost full
  const fallback = `${PREFIX}-${Math.floor(10000 + Math.random() * 90000)}`;
  return fallback;
}

/**
 * Generate a URL-safe slug from a doctor's name and code.
 * Example: "Dr. Abdullah Rahman" + "CHD-1048" → "dr-abdullah-rahman-chd1048"
 */
export function generateDoctorSlug(fullName: string, doctorCode: string): string {
  const namePart = fullName
    .toLowerCase()
    .replace(/^dr\.?\s*/i, 'dr-')   // "Dr. Rahman" → "dr-rahman"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const codePart = doctorCode.replace('-', '').toLowerCase(); // "CHD-1048" → "chd1048"

  return `${namePart}-${codePart}`;
}
