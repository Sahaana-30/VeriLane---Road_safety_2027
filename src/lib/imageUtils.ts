import { FIELD_LIMITS } from '../types/verilane';

export interface ProcessedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  metadataRemoved: true;
}

/**
 * Loads an uploaded image, redraws it onto an HTML5 Canvas (which strips
 * ALL EXIF, GPS location, device, and timestamp metadata), and compresses
 * it iteratively so the base64 data URL stays comfortably under 200 KB.
 */
export async function compressAndStripImage(file: File): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  const originalBytes = file.size;

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = bitmapUrl;
    });

    const maxEdge = 960;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    let dataUrl = '';
    const qualities = [0.76, 0.64, 0.52, 0.42, 0.34];

    for (let attempt = 0; attempt < 3; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        const candidate = canvas.toDataURL('image/jpeg', q);
        if (candidate.length <= FIELD_LIMITS.photoDataUrlMax - 1500) {
          dataUrl = candidate;
          break;
        }
      }
      if (dataUrl) break;

      width = Math.max(320, Math.round(width * 0.72));
      height = Math.max(240, Math.round(height * 0.72));
    }

    if (!dataUrl || dataUrl.length > FIELD_LIMITS.photoDataUrlMax) {
      throw new Error('Image is still too large after compression. Try a simpler crop.');
    }

    const base64Part = dataUrl.split(',')[1] ?? '';
    const compressedBytes = Math.round((base64Part.length * 3) / 4);

    return {
      dataUrl,
      originalBytes,
      compressedBytes,
      width,
      height,
      metadataRemoved: true,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
