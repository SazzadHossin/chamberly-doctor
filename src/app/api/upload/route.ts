import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';

const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', ...ALLOWED_IMAGE_EXTENSIONS];

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_DOCUMENT_MIME_TYPES = ['application/pdf', ...ALLOWED_IMAGE_MIME_TYPES];

/**
 * Validate that actual buffer content matches claimed extension and MIME type
 */
function validateBufferContent(buffer: Buffer, ext: string, mime: string): boolean {
  if (buffer.length < 12) return false;

  if (ext === '.pdf' || mime === 'application/pdf') {
    if (ext !== '.pdf' || mime !== 'application/pdf') return false;
    // %PDF-
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2D
    );
  }

  if (ext === '.jpg' || ext === '.jpeg' || mime === 'image/jpeg') {
    if ((ext !== '.jpg' && ext !== '.jpeg') || mime !== 'image/jpeg') return false;
    // JPEG header: FF D8 FF
    return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  }

  if (ext === '.png' || mime === 'image/png') {
    if (ext !== '.png' || mime !== 'image/png') return false;
    // PNG header: 89 50 4E 47 0D 0A 1A 0A
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4E &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0D &&
      buffer[5] === 0x0A &&
      buffer[6] === 0x1A &&
      buffer[7] === 0x0A
    );
  }

  if (ext === '.webp' || mime === 'image/webp') {
    if (ext !== '.webp' || mime !== 'image/webp') return false;
    // RIFF....WEBP
    return (
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    );
  }

  return false;
}

export async function POST(request: Request) {
  try {
    // 0. Enforce rate limiting to prevent DoS / storage flooding (max 10 uploads per minute per IP)
    const clientIp = getClientIp(request);
    const rateLimited = await isRateLimited(clientIp, 'file_upload', 10, 60);
    if (rateLimited) {
      return NextResponse.json(
        { error: 'Too many upload requests. Please slow down and try again in a minute.' },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // 1. Enforce file size limit (max 5MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 5MB limit' }, { status: 400 });
    }

    // 2. Validate file extension
    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        { error: 'Invalid file extension. Only .jpg, .jpeg, .png, .webp, and .pdf are allowed.' },
        { status: 400 }
      );
    }

    // 3. Validate MIME type
    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, WEBP, and PDF files are allowed.' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length > MAX_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 5MB limit' }, { status: 400 });
    }

    // 4. Validate actual buffer content (magic bytes) to prevent spoofing
    if (!validateBufferContent(buffer, ext, file.type)) {
      return NextResponse.json(
        { error: 'File content does not match the specified file type' },
        { status: 400 }
      );
    }

    // 5. Determine storage destination:
    // NEVER trust client-supplied isPublic parameter.
    // Public storage is strictly restricted to legitimate, authenticated avatar images.
    const purpose = formData.get('purpose')?.toString().toLowerCase();
    const isAvatarCandidate = purpose === 'avatar' || file.name.toLowerCase().includes('avatar');

    let targetDir: string;

    if (isAvatarCandidate) {
      // PDF or non-image files can NEVER be avatars
      if (ext === '.pdf' || file.type === 'application/pdf' || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
        return NextResponse.json(
          { error: 'Invalid avatar file. Only JPEG, PNG, and WEBP images are supported.' },
          { status: 400 }
        );
      }

      // Reject sensitive keywords in avatar filenames
      const lowerName = file.name.toLowerCase();
      if (lowerName.includes('nid') || lowerName.includes('bmdc') || lowerName.includes('cert') || lowerName.includes('scan')) {
        return NextResponse.json(
          { error: 'Sensitive documents cannot be uploaded as avatars' },
          { status: 400 }
        );
      }

      // Caller authentication: only authenticated users can upload avatars
      const cookieStore = await cookies();
      let token = cookieStore.get('token')?.value;
      if (!token) {
        const authHeader = request.headers.get('authorization');
        if (authHeader?.startsWith('Bearer ')) {
          token = authHeader.substring(7);
        }
      }

      const session = token ? await verifyUserSession(token) : null;
      if (!session) {
        return NextResponse.json(
          { error: 'Unauthorized: Authentication required to upload profile avatar' },
          { status: 401 }
        );
      }

      targetDir = path.join(process.cwd(), 'public', 'uploads');
    } else {
      // All other files (BMDC certificates, NID scans, verification documents)
      // are ALWAYS written to private storage outside the public web root.
      targetDir = path.join(process.cwd(), 'storage', 'secure_uploads');
    }

    // Ensure target directory exists
    await fs.mkdir(targetDir, { recursive: true });

    // Generate unpredictable safe filename to prevent enumeration and path traversal
    const timestamp = Date.now();
    const randomSuffix = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const cleanBaseName = path.basename(file.name, ext).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 30);
    const safeFilename = `${timestamp}_${randomSuffix}_${cleanBaseName}${ext}`;
    const filePath = path.join(targetDir, safeFilename);

    // Write file to target directory
    await fs.writeFile(filePath, buffer);

    // Return the authorized API file URL
    const fileUrl = `/api/files/${safeFilename}`;

    return NextResponse.json({
      message: 'File uploaded successfully',
      fileUrl,
    });
  } catch (error) {
    console.error('File upload API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
