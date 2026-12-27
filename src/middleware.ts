import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const jwtSecretStr = process.env.JWT_SECRET;
const JWT_SECRET = new TextEncoder().encode(
  jwtSecretStr || 'fallback_secret_only_for_dev'
);

interface JWTPayload {
  userId: string;
  email: string | null;
  phone: string | null;
  role?: string;
  roles?: string[];
  tenantId: string | null;
  isOnboarded?: boolean;
  hasCompletedSetup?: boolean;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always pass through static assets, API routes, and public waiting room TV displays
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/portal/display/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const tokenCookie = request.cookies.get('token');
  const token = tokenCookie?.value;

  let payload: JWTPayload | null = null;
  if (token) {
    try {
      const { payload: verified } = await jwtVerify(token, JWT_SECRET);
      payload = verified as unknown as JWTPayload;
    } catch {
      if (
        pathname.startsWith('/dashboard') ||
        pathname.startsWith('/portal') ||
        pathname.startsWith('/admin') ||
        pathname.startsWith('/staff')
      ) {
        const response = NextResponse.redirect(new URL('/login', request.url));
        response.cookies.delete('token');
        return response;
      }
    }
  }

  // Protected route check
  if (!payload) {
    if (
      pathname.startsWith('/dashboard') ||
      pathname.startsWith('/portal') ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/staff')
    ) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    return NextResponse.next();
  }

  // Get user role(s)
  const userRole = payload.role;
  const userRoles = payload.roles || (userRole ? [userRole] : []);

  const hasRole = (...roles: string[]) => roles.some((r) => userRoles.includes(r));

  // Redirect away from login/register if already logged in
  if (pathname === '/login' || pathname === '/register') {
    if (hasRole('admin', 'support_staff')) {
      return NextResponse.redirect(new URL('/admin', request.url));
    } else if (hasRole('doctor', 'assistant')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    } else if (hasRole('patient')) {
      return NextResponse.redirect(new URL('/portal', request.url));
    }
  }

  // Role-based path authorization
  if (pathname.startsWith('/admin') && !hasRole('admin', 'support_staff')) {
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  if (pathname.startsWith('/staff') && !hasRole('support_staff', 'admin')) {
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  if (pathname.startsWith('/dashboard') && !hasRole('doctor', 'assistant')) {
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  if (pathname.startsWith('/portal') && !hasRole('patient')) {
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/portal/:path*',
    '/admin/:path*',
    '/staff/:path*',
    '/login',
    '/register',
  ],
};
