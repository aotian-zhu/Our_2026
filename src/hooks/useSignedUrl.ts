import { useEffect, useState } from 'react';
import { getSignedUrl, getSignedUrls } from '../lib/storage';

/**
 * Resolves a single signed URL lazily when enabled is true.
 */
export function useSignedUrl(path: string | null | undefined, enabled = true): {
  url: string | null;
  loading: boolean;
} {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !path) {
      setUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getSignedUrl(path)
      .then((res) => {
        if (!cancelled) setUrl(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [path, enabled]);

  return { url, loading };
}

/**
 * Batch-resolves signed URLs for multiple storage paths in one request.
 */
export function useSignedUrlMap(paths: string[]): {
  urlMap: Map<string, string>;
  loading: boolean;
} {
  const [urlMap, setUrlMap] = useState<Map<string, string>>(() => new Map());
  const [loading, setLoading] = useState(false);

  const key = Array.from(new Set(paths.filter(Boolean))).sort().join('|');

  useEffect(() => {
    if (!key) {
      setUrlMap(new Map());
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getSignedUrls(key.split('|'))
      .then((map) => {
        if (!cancelled) setUrlMap(map);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [key]);

  return { urlMap, loading };
}
