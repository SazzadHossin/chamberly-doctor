/**
 * compress-image.ts
 *
 * Client-side image compression using HTML5 Canvas.
 * Resizes and converts any uploaded image file to WebP format.
 *
 * Usage:
 *   const webpBlob = await compressToWebP(file, 800, 0.82);
 *   const thumbBlob = await compressToWebP(file, 200, 0.75);
 */

export interface CompressOptions {
  /** Maximum width in pixels. Height scales proportionally. Default: 800 */
  maxWidthPx?: number;
  /** WebP quality from 0 to 1. Default: 0.82 */
  quality?: number;
}

/**
 * Compress and convert an image File to a WebP Blob using canvas.
 * Returns the original file as-is if the browser doesn't support WebP output.
 */
export async function compressToWebP(
  file: File,
  options: CompressOptions = {}
): Promise<Blob> {
  const { maxWidthPx = 800, quality = 0.82 } = options;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      // Calculate scaled dimensions preserving aspect ratio
      let { width, height } = img;
      if (width > maxWidthPx) {
        height = Math.round((height * maxWidthPx) / width);
        width = maxWidthPx;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        // Fallback: return the original file if canvas context fails
        resolve(file);
        return;
      }

      // Draw image onto canvas
      ctx.drawImage(img, 0, 0, width, height);

      // Convert to WebP blob
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            // Fallback if WebP is not supported
            resolve(file);
            return;
          }
          resolve(blob);
        },
        'image/webp',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image for compression'));
    };

    img.src = url;
  });
}

/**
 * Convenience: compress to full size (800px) and thumbnail (200px) simultaneously.
 * Returns { full, thumbnail } as File objects with .webp extension.
 */
export async function compressProfileImage(file: File): Promise<{
  full: File;
  thumbnail: File;
}> {
  const [fullBlob, thumbBlob] = await Promise.all([
    compressToWebP(file, { maxWidthPx: 800, quality: 0.82 }),
    compressToWebP(file, { maxWidthPx: 200, quality: 0.75 }),
  ]);

  const baseName = file.name.replace(/\.[^.]+$/, '');
  const full = new File([fullBlob], `${baseName}.webp`, { type: 'image/webp' });
  const thumbnail = new File([thumbBlob], `${baseName}_thumb.webp`, { type: 'image/webp' });

  return { full, thumbnail };
}
