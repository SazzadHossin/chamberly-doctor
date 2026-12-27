import { promises as fs } from 'fs';
import path from 'path';

export interface StorageResult {
  fileUrl: string;
  storageType: 'local' | 'cloud';
}

/**
 * Storage adapter supporting local filesystem and S3 / Cloudflare R2 buckets.
 */
export async function saveStorageFile(
  buffer: Buffer,
  safeFilename: string,
  isPublic: boolean,
  contentType: string
): Promise<StorageResult> {
  const bucketName = process.env.R2_BUCKET_NAME || process.env.S3_BUCKET_NAME;
  const endpoint = process.env.R2_ENDPOINT || process.env.S3_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

  // Cloud bucket storage mode
  if (bucketName && endpoint && accessKeyId && secretAccessKey) {
    try {
      // In production with S3 / Cloudflare R2 configured
      // @ts-expect-error - optional cloud client when S3 / R2 is configured
      const s3Module: any = await import('@aws-sdk/client-s3').catch(() => null);
      if (s3Module) {
        const { S3Client, PutObjectCommand } = s3Module;
        const client = new S3Client({
          region: process.env.AWS_REGION || 'auto',
          endpoint: endpoint,
          credentials: {
            accessKeyId,
            secretAccessKey,
          },
        });

        await client.send(
          new PutObjectCommand({
            Bucket: bucketName,
            Key: safeFilename,
            Body: buffer,
            ContentType: contentType,
            ACL: isPublic ? 'public-read' : 'private',
          })
        );

        const publicBaseUrl = process.env.STORAGE_PUBLIC_URL || endpoint;
        const fileUrl = isPublic
          ? `${publicBaseUrl}/${bucketName}/${safeFilename}`
          : `/api/files/${safeFilename}`;

        return { fileUrl, storageType: 'cloud' };
      }
    } catch (cloudErr) {
      console.warn('[Storage] Cloud storage upload failed, falling back to local:', cloudErr);
    }
  }

  // Local filesystem fallback
  const targetDir = isPublic
    ? path.join(process.cwd(), 'public', 'uploads')
    : path.join(process.cwd(), 'storage', 'secure_uploads');

  await fs.mkdir(targetDir, { recursive: true });
  const filePath = path.join(targetDir, safeFilename);
  await fs.writeFile(filePath, buffer);

  const fileUrl = isPublic
    ? `/uploads/${safeFilename}`
    : `/api/files/${safeFilename}`;

  return { fileUrl, storageType: 'local' };
}

/**
 * Retrieves a private file buffer either from S3 / R2 or local secure storage.
 */
export async function readStorageFile(
  safeFilename: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  // Prevent directory traversal
  const sanitized = path.basename(safeFilename);

  const bucketName = process.env.R2_BUCKET_NAME || process.env.S3_BUCKET_NAME;
  const endpoint = process.env.R2_ENDPOINT || process.env.S3_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

  if (bucketName && endpoint && accessKeyId && secretAccessKey) {
    try {
      // @ts-expect-error - optional cloud client when S3 / R2 is configured
      const s3Module: any = await import('@aws-sdk/client-s3').catch(() => null);
      if (s3Module) {
        const { S3Client, GetObjectCommand } = s3Module;
        const client = new S3Client({
          region: process.env.AWS_REGION || 'auto',
          endpoint: endpoint,
          credentials: {
            accessKeyId,
            secretAccessKey,
          },
        });

        const res = await client.send(
          new GetObjectCommand({
            Bucket: bucketName,
            Key: sanitized,
          })
        );

        if (res.Body) {
          const bytes = await res.Body.transformToByteArray();
          return {
            buffer: Buffer.from(bytes),
            contentType: res.ContentType || 'application/octet-stream',
          };
        }
      }
    } catch (cloudErr) {
      console.warn('[Storage] Cloud file fetch failed, checking local:', cloudErr);
    }
  }

  // Local fallback
  const localPrivatePath = path.join(process.cwd(), 'storage', 'secure_uploads', sanitized);
  try {
    const buffer = await fs.readFile(localPrivatePath);
    const ext = path.extname(sanitized).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.webp') contentType = 'image/webp';

    return { buffer, contentType };
  } catch {
    return null;
  }
}
