export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1600;
const QUALITY = 0.8;

function supportsWebpEncode(canvas: HTMLCanvasElement): boolean {
  try {
    return canvas.toDataURL('image/webp', QUALITY).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法讀取圖片檔案'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('瀏覽器不支援 Canvas 圖片壓縮');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = supportsWebpEncode(canvas) ? 'image/webp' : 'image/jpeg';
    const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('圖片壓縮失敗'));
        },
        mimeType,
        QUALITY,
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return {
      blob,
      mimeType,
      fileName: `${baseName}.${ext}`,
      sizeBytes: blob.size,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function dataUrlToBlob(dataUrl: string): { blob: Blob; mimeType: string; ext: string } {
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const base64 = parts[1] || '';
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const ext = mimeType.includes('pdf')
    ? 'pdf'
    : mimeType.includes('webp')
      ? 'webp'
      : mimeType.includes('png')
        ? 'png'
        : 'jpg';

  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    blob: new Blob([bytes], { type: mimeType }),
    mimeType,
    ext,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
