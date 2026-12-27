/**
 * Client-side JWT decoder — reads the `token` cookie and extracts the payload.
 * Does NOT verify the signature (that's the middleware's job).
 * Safe to use in Client Components for reading role/user info.
 */

export interface AuthPayload {
  userId: string;
  email: string | null;
  phone: string | null;
  role: string;
  tenantId: string | null;
  name: string | null;
}

function base64UrlDecode(str: string): string {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '=='.slice((2 - base64.length * 3) & 3);
  return atob(padded);
}

export function getAuthPayload(): AuthPayload | null {
  if (typeof document === 'undefined') return null;

  const match = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
  if (!match) return null;

  try {
    const parts = match[1].split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    return payload as AuthPayload;
  } catch {
    return null;
  }
}

export function hasRole(payload: AuthPayload | null, role: string): boolean {
  return payload?.role === role;
}

export async function fetchAuthPayload(): Promise<AuthPayload | null> {
  try {
    const res = await fetch('/api/auth/session?t=' + Date.now(), {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.session;
  } catch {
    return null;
  }
}
