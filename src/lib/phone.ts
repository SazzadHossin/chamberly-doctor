/**
 * Phone number normalization utility.
 * Converts Bangladeshi phone numbers to E.164 format (+8801XXXXXXXXX).
 * This prevents duplicate patients registered with different formats
 * of the same phone number (01711... vs +8801711... vs 1711...).
 */

/**
 * Normalize a Bangladeshi phone number to E.164 format.
 * Returns the normalized number or null if the input is clearly invalid.
 */
const banglaToEnglishMap: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
};

export function normalizePhone(phone: string): string | null {
  if (!phone) return null;

  // Convert Bangla digits to English digits
  const converted = phone.replace(/[০-৯]/g, (char) => banglaToEnglishMap[char] || char);

  // Strip all non-numeric characters except leading +
  const cleaned = converted.trim();
  const digits = cleaned.replace(/\D/g, '');

  let candidate: string | null = null;

  // E.164 already: +8801XXXXXXXXX (13 digits with country code)
  if (cleaned.startsWith('+880') && digits.length === 13) {
    candidate = '+' + digits;
  }
  // Already has 88 prefix: 88017XXXXXXXX (13 digits)
  else if (digits.startsWith('880') && digits.length === 13) {
    candidate = '+' + digits;
  }
  // Local format: 01XXXXXXXXX (11 digits starting with 01)
  else if (digits.startsWith('01') && digits.length === 11) {
    candidate = '+88' + digits;
  }
  // Shorter local format: 1XXXXXXXXXX (10 digits starting with 1)
  else if (digits.startsWith('1') && digits.length === 10) {
    candidate = '+880' + digits;
  }

  // Validate operator prefix if candidate was constructed
  if (candidate && candidate.length === 14 && candidate.startsWith('+8801')) {
    const operatorDigit = candidate.charAt(5);
    const validOperators = ['3', '4', '5', '6', '7', '8', '9'];
    if (validOperators.includes(operatorDigit)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Check if two phone strings refer to the same number after normalization.
 */
export function isSamePhone(a: string, b: string): boolean {
  return normalizePhone(a) === normalizePhone(b);
}
