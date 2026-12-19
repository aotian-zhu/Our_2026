import { SIGNED_URL_TTL_SECONDS, STORAGE_BUCKET } from '../config/constants';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase';

interface CacheEntry {
  url: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CacheEntry>();

// Clear cached URLs whenever auth state changes (e.g. sign out or admin sign in)
// so private/public permissions are always re-checked freshly.
export function clearSignedUrlCache(): void {
  signedUrlCache.clear();
}

export function invalidateSignedUrl(path: string): void {
  signedUrlCache.delete(path);
}

/**
 * Fetches signed URLs for a batch of private-bucket paths in a single round trip,
 * reusing fresh cached URLs when still valid (> 5 min remaining).
 */
export async function getSignedUrls(paths: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const now = Date.now();
  const refreshBufferMs = 5 * 60 * 1000;
  const uniqueMissing: string[] = [];
  const seen = new Set<string>();

  for (const rawPath of paths) {
    if (!rawPath || seen.has(rawPath)) continue;
    seen.add(rawPath);
    const cached = signedUrlCache.get(rawPath);
    if (cached && cached.expiresAt - refreshBufferMs > now) {
      result.set(rawPath, cached.url);
    } else {
      uniqueMissing.push(rawPath);
    }
  }

  if (uniqueMissing.length === 0) return result;

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(uniqueMissing, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    return result;
  }

  const expiresAt = Date.now() + SIGNED_URL_TTL_SECONDS * 1000;
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      signedUrlCache.set(item.path, { url: item.signedUrl, expiresAt });
      result.set(item.path, item.signedUrl);
    }
  }

  return result;
}

export async function getSignedUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const map = await getSignedUrls([path]);
  return map.get(path) ?? null;
}

/**
 * Uploads a Blob/File to Supabase Storage using XMLHttpRequest so we can display
 * real upload progress (0–100%) on mobile and for larger videos.
 */
export async function uploadWithProgress(
  path: string,
  file: Blob,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Authentication required before uploading media.');
  }

  const encodedPath = path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const endpoint = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', contentType || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed (${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.message) message = parsed.message;
          else if (parsed?.error) message = parsed.error;
        } catch {
          // keep default message
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(file);
  });
}

export async function removeStoragePaths(paths: (string | null | undefined)[]): Promise<void> {
  const clean = Array.from(new Set(paths.filter((p): p is string => Boolean(p))));
  if (clean.length === 0) return;
  clean.forEach(invalidateSignedUrl);
  await supabase.storage.from(STORAGE_BUCKET).remove(clean);
}
