import { Platform } from 'react-native';

import {
  getCoverExtensionForMime,
  type AllowedCoverMimeType,
} from './library-schemas';

export const COVER_COMPRESSION_THRESHOLD_BYTES = 350 * 1024; // 350 KB
export const COVER_MAX_HEIGHT_PX = 900;
export const COVER_COMPRESSION_QUALITY = 0.82;

export interface CompressedCoverResult {
  readonly blob: Blob;
  readonly mimeType: AllowedCoverMimeType;
  readonly extension: 'jpg' | 'png' | 'webp';
  readonly compressed: boolean;
}

/**
 * Comprime capas maiores que 350 KB no ambiente Web usando Canvas nativo
 * (sem dependências externas), protegendo os limites gratuitos de Storage/egress.
 * Em caso de erro ou se o arquivo comprimido não ficar menor, mantém o original.
 */
export async function compressCoverBlobIfNeeded(
  blob: Blob,
  originalMimeType: AllowedCoverMimeType
): Promise<CompressedCoverResult> {
  const fallback: CompressedCoverResult = {
    blob,
    mimeType: originalMimeType,
    extension: getCoverExtensionForMime(originalMimeType),
    compressed: false,
  };

  if (
    Platform.OS !== 'web' ||
    blob.size <= COVER_COMPRESSION_THRESHOLD_BYTES ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof window === 'undefined' ||
    typeof window.Image === 'undefined'
  ) {
    return fallback;
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new window.Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('image_load_failed'));
      imageEl.src = objectUrl!;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (srcWidth <= 0 || srcHeight <= 0) {
      return fallback;
    }

    const scale =
      srcHeight > COVER_MAX_HEIGHT_PX ? COVER_MAX_HEIGHT_PX / srcHeight : 1;
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return fallback;
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const targetMime: AllowedCoverMimeType =
      originalMimeType === 'image/webp' ? 'image/webp' : 'image/jpeg';

    const compressedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (result) => resolve(result),
        targetMime,
        COVER_COMPRESSION_QUALITY
      );
    });

    if (
      !compressedBlob ||
      compressedBlob.size === 0 ||
      compressedBlob.size >= blob.size
    ) {
      return fallback;
    }

    return {
      blob: compressedBlob,
      mimeType: targetMime,
      extension: getCoverExtensionForMime(targetMime),
      compressed: true,
    };
  } catch {
    return fallback;
  } finally {
    if (objectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
