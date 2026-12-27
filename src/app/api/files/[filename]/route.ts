import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { promises as fs } from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  try {
    const { filename } = await params;

    // 1. Strict filename sanitization and traversal prevention
    const sanitizedFilename = path.basename(filename);
    if (!sanitizedFilename || sanitizedFilename !== filename) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    // Only allow alphanumeric characters, underscores, hyphens, and dots
    if (!/^[a-zA-Z0-9_\-\.]+$/.test(sanitizedFilename)) {
      return NextResponse.json({ error: 'Invalid filename format' }, { status: 400 });
    }

    const ext = path.extname(sanitizedFilename).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    // 2. Resolve target directories
    const secureStorageDir = path.resolve(process.cwd(), 'storage', 'secure_uploads');
    const publicUploadsDir = path.resolve(process.cwd(), 'public', 'uploads');

    const secureFilePath = path.resolve(secureStorageDir, sanitizedFilename);
    const publicFilePath = path.resolve(publicUploadsDir, sanitizedFilename);

    // Ensure resolved path stays strictly within allowed directories
    if (!secureFilePath.startsWith(secureStorageDir) && !publicFilePath.startsWith(publicUploadsDir)) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
    }

    let filePath: string | null = null;
    let isSecureDocument = false;

    // Check secure storage first
    try {
      await fs.access(secureFilePath);
      filePath = secureFilePath;
      isSecureDocument = true;
    } catch {
      // Check public storage
      try {
        await fs.access(publicFilePath);
        filePath = publicFilePath;
        // Even if in public folder, check if it's sensitive (e.g. NID/BMDC)
        isSecureDocument = !sanitizedFilename.toLowerCase().includes('avatar');
      } catch {
        return new NextResponse('File not found', { status: 404 });
      }
    }

    if (!filePath) {
      return new NextResponse('File not found', { status: 404 });
    }

    // 3. Authorization check for sensitive documents
    if (isSecureDocument) {
      const cookieStore = await cookies();
      let token = cookieStore.get('token')?.value;

      // Also check Authorization header
      if (!token) {
        const authHeader = request.headers.get('authorization');
        if (authHeader?.startsWith('Bearer ')) {
          token = authHeader.substring(7);
        }
      }

      if (!token) {
        return NextResponse.json(
          { error: 'Unauthorized: Authentication required to access sensitive verification documents' },
          { status: 401 }
        );
      }

      const payload = await verifyUserSession(token);
      if (!payload) {
        return NextResponse.json(
          { error: 'Unauthorized: Invalid or expired session' },
          { status: 401 }
        );
      }

      let isAuthorized = false;

      // Rule A: Admin has full access
      if (payload.role === 'admin') {
        isAuthorized = true;
      }
      // Rule B: Support Staff requires explicit can_manage_doctors permission
      else if (payload.role === 'support_staff') {
        const staffPerm = await prisma.staff_permissions.findUnique({
          where: { staff_user_id: payload.userId },
        });
        if (staffPerm?.can_manage_doctors) {
          isAuthorized = true;
        }
      }
      // Rule C: Doctor can ONLY access their own sensitive documents
      else if (payload.role === 'doctor') {
        const doctorProfile = await prisma.doctor_profiles.findFirst({
          where: { user_id: payload.userId },
          select: { id: true, bmdc_url: true, nid_url: true },
        });

        if (
          doctorProfile &&
          (doctorProfile.bmdc_url?.includes(sanitizedFilename) ||
            doctorProfile.nid_url?.includes(sanitizedFilename))
        ) {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        return NextResponse.json(
          { error: 'Forbidden: You do not have permission to view this sensitive document' },
          { status: 403 }
        );
      }
    }

    // 4. Read file content
    const fileBuffer = await fs.readFile(filePath);

    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.webp') contentType = 'image/webp';

    // 5. Response headers: strict no-store for sensitive, short-term public cache for avatars
    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
    };

    if (isSecureDocument) {
      headers['Cache-Control'] = 'private, no-cache, no-store, must-revalidate';
      headers['Pragma'] = 'no-cache';
      headers['Expires'] = '0';
    } else {
      headers['Cache-Control'] = 'public, max-age=86400, stale-while-revalidate=3600';
    }

    return new NextResponse(fileBuffer, { headers });
  } catch (err) {
    console.error('File delivery error:', err);
    return new NextResponse('File not found', { status: 404 });
  }
}
