/**
 * Translation Utility using Google's Free Translation API
 */

export async function translateText(text: string, from: string, to: string): Promise<string> {
  try {
    const trimmed = text.trim();
    if (!trimmed) return '';
    
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url);
    if (!res.ok) return text;
    
    const json = await res.json();
    if (json && json[0] && json[0][0] && json[0][0][0]) {
      return json[0][0][0];
    }
    return text;
  } catch (error) {
    console.error('Translation error:', error);
    return text;
  }
}

/**
 * Automatically translates a name between English and Bangla.
 * Stored in DB in the format: "English Name | Bangla Name"
 */
export async function autoTranslateName(name: string): Promise<string> {
  const trimmedName = name.trim();
  if (!trimmedName) return '';
  
  // If the name already contains the delimiter, return as-is
  if (trimmedName.includes('|')) {
    return trimmedName;
  }
  
  // Detect if name has Bangla characters (Unicode block for Bengali: 0980-09FF)
  const isBangla = /[\u0980-\u09FF]/.test(trimmedName);
  
  if (isBangla) {
    const enName = await translateText(trimmedName, 'bn', 'en');
    return `${enName} | ${trimmedName}`;
  } else {
    const bnName = await translateText(trimmedName, 'en', 'bn');
    return `${trimmedName} | ${bnName}`;
  }
}
