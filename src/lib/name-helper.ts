/**
 * Patient name utilities for two-column bilingual name storage.
 *
 * Storage convention:
 *   name_en — English/Latin script name (may be empty string)
 *   name_bn — Bangla script name (may be empty string)
 *
 * At least one of the two must be non-empty. Never use the pipe-delimited
 * "English | Bangla" single-string format for patient names.
 */

/**
 * Resolve the display name to show based on the active language.
 * Falls back to whichever field is available if the preferred one is empty.
 * Returns empty string only when both fields are empty (legacy/corrupt record).
 */
export function resolvePatientName(
  nameEn: string | null | undefined,
  nameBn: string | null | undefined,
  lang: 'en' | 'bn',
): string {
  const en = nameEn?.trim() || '';
  const bn = nameBn?.trim() || '';
  if (lang === 'bn') return bn || en;
  return en || bn;
}

/**
 * Returns true if the string contains any Bangla Unicode characters (U+0980–U+09FF).
 * Used to detect which column a doctor/assistant-entered free-text name belongs in
 * when separate EN/BN inputs are not available.
 */
export function hasBanglaChars(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function formatDigitsByLanguage(text: string | number | null, lang: 'en' | 'bn'): string {
  if (text === null || text === undefined) return '';
  const str = String(text);
  const enDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  if (lang === 'bn') {
    return str.split('').map((char) => {
      const idx = enDigits.indexOf(char);
      return idx > -1 ? bnDigits[idx] : char;
    }).join('');
  } else {
    return str.split('').map((char) => {
      const idx = bnDigits.indexOf(char);
      return idx > -1 ? enDigits[idx] : char;
    }).join('');
  }
}

/**
 * @deprecated Use resolvePatientName() for patient names.
 *
 * Backward-compatibility shim for doctor/assistant name display in legacy
 * components (Sidebar, settings, assistants pages) that have not yet been
 * migrated. These pages store names as plain strings (never pipe-delimited)
 * so this function simply returns the input unchanged.
 *
 * Do NOT use for patient names. Do NOT introduce new callers.
 */
export function formatNameByLanguage(name: string | null, lang: 'en' | 'bn'): string {
  if (!name) return '';
  // Legacy support: if a pipe-delimited string somehow exists in the doctor/assistant
  // name field (should never happen after the 2026-08 migration), parse it.
  if (name.includes('|')) {
    const [en = '', bn = ''] = name.split('|').map((p) => p.trim());
    return lang === 'bn' ? (bn || en || name) : (en || bn || name);
  }
  return name;
}
