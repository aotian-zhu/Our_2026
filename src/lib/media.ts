import {
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
  DISPLAY_IMAGE_MAX_DIM,
  MAX_IMAGE_INPUT_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  THUMB_IMAGE_MAX_DIM,
} from '../config/constants';

export interface ProcessedImage {
  displayBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  mimeType: string;
  extension: string;
}

export interface VideoMeta {
  width: number | null;
  height: number | null;
  durationSec: number | null;
  posterBlob: Blob | null;
}

function getExtensionFromMime(mime: string, fallbackName: string): string {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'video/mp4') return 'mp4';
  if (mime === 'video/webm') return 'webm';
  if (mime === 'video/quicktime') return 'mov';
  const ext = fallbackName.split('.').pop()?.toLowerCase();
  if (ext && /^[a-z0-9]{2,5}$/.test(ext)) return ext;
  return 'bin';
}

export function isImageFile(file: File): boolean {
  if (ACCEPTED_IMAGE_TYPES.includes(file.type)) return true;
  return /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name);
}

export function isVideoFile(file: File): boolean {
  if (ACCEPTED_VIDEO_TYPES.includes(file.type)) return true;
  return /\.(mp4|webm|mov)$/i.test(file.name);
}

export function validateImageFile(file: File): 'ok' | 'type' | 'size' {
  if (!isImageFile(file)) return 'type';
  if (file.size > MAX_IMAGE_INPUT_BYTES) return 'size';
  return 'ok';
}

export function validateVideoFile(file: File): 'ok' | 'type' | 'size' {
  if (!isVideoFile(file)) return 'type';
  if (file.size > MAX_VIDEO_SIZE_BYTES) return 'size';
  return 'ok';
}

function loadHtmlImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas encoding failed'));
      },
      mime,
      quality
    );
  });
}

function detectWebpSupport(): boolean {
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    return c.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

const SUPPORTS_WEBP = typeof document !== 'undefined' ? detectWebpSupport() : false;

function resizeToCanvas(img: HTMLImageElement, maxDim: number): { canvas: HTMLCanvasElement; width: number; height: number } {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  let width = srcW;
  let height = srcH;
  if (srcW > maxDim || srcH > maxDim) {
    if (srcW >= srcH) {
      width = maxDim;
      height = Math.round((srcH / srcW) * maxDim);
    } else {
      height = maxDim;
      width = Math.round((srcW / srcH) * maxDim);
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, width: canvas.width, height: canvas.height };
}

/**
 * Compresses an uploaded photo into:
 *  - displayBlob (max 1920px, high visual quality)
 *  - thumbBlob (max 640px, lightweight for cards & carousels)
 * Falls back gracefully for GIF (to preserve animation) or undecodable HEIC.
 */
export async function processImageForUpload(file: File): Promise<ProcessedImage> {
  // Keep animated GIFs intact as-is
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) {
    return {
      displayBlob: file,
      thumbBlob: file,
      width: 0,
      height: 0,
      mimeType: 'image/gif',
      extension: 'gif',
    };
  }

  try {
    const img = await loadHtmlImage(file);
    const outputMime = SUPPORTS_WEBP ? 'image/webp' : 'image/jpeg';
    const extension = outputMime === 'image/webp' ? 'webp' : 'jpg';

    const display = resizeToCanvas(img, DISPLAY_IMAGE_MAX_DIM);
    const thumb = resizeToCanvas(img, THUMB_IMAGE_MAX_DIM);

    const displayBlob = await canvasToBlob(display.canvas, outputMime, 0.84);
    const thumbBlob = await canvasToBlob(thumb.canvas, outputMime, 0.76);

    return {
      displayBlob,
      thumbBlob,
      width: display.width,
      height: display.height,
      mimeType: outputMime,
      extension,
    };
  } catch {
    // Fallback for formats a browser canvas cannot decode directly (e.g. some HEIC files on desktop)
    const mimeType = file.type || 'image/jpeg';
    return {
      displayBlob: file,
      thumbBlob: file,
      width: 0,
      height: 0,
      mimeType,
      extension: getExtensionFromMime(mimeType, file.name),
    };
  }
}

/**
 * Best-effort extraction of video dimensions, duration, and a lightweight poster frame.
 * Never throws if browser codec cannot render the video locally.
 */
export function extractVideoMetadata(file: File): Promise<VideoMeta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (meta: VideoMeta) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      video.src = '';
      resolve(meta);
    };

    const timer = window.setTimeout(() => {
      finish({ width: null, height: null, durationSec: null, posterBlob: null });
    }, 6000);

    video.onerror = () => {
      window.clearTimeout(timer);
      finish({ width: null, height: null, durationSec: null, posterBlob: null });
    };

    video.onloadedmetadata = () => {
      const width = video.videoWidth || null;
      const height = video.videoHeight || null;
      const durationSec = Number.isFinite(video.duration) ? Math.round(video.duration * 10) / 10 : null;
      const targetTime = durationSec && durationSec > 1 ? 0.5 : 0;

      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timer);
        finish({ width, height, durationSec, posterBlob: null });
      }
    };

    video.onseeked = async () => {
      window.clearTimeout(timer);
      const width = video.videoWidth || null;
      const height = video.videoHeight || null;
      const durationSec = Number.isFinite(video.duration) ? Math.round(video.duration * 10) / 10 : null;
      try {
        if (!width || !height) {
          finish({ width, height, durationSec, posterBlob: null });
          return;
        }
        const scale = Math.min(1, THUMB_IMAGE_MAX_DIM / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish({ width, height, durationSec, posterBlob: null });
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const mime = SUPPORTS_WEBP ? 'image/webp' : 'image/jpeg';
        const posterBlob = await canvasToBlob(canvas, mime, 0.78);
        finish({ width, height, durationSec, posterBlob });
      } catch {
        finish({ width, height, durationSec, posterBlob: null });
      }
    };

    video.src = url;
  });
}

export function getVideoExtension(file: File): string {
  return getExtensionFromMime(file.type, file.name);
}

export function formatFileSizeMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}
