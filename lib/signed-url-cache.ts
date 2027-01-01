export type SignedUrlBucket = 'capas' | 'avatares';

/**
 * TTL de 45 minutos (abaixo da expiração de 60 min das URLs assinadas do Supabase)
 * para economizar egress e chamadas repetidas de `createSignedUrl(s)` durante a sessão.
 */
export const SIGNED_URL_TTL_MS = 45 * 60 * 1000;
export const SIGNED_URL_CACHE_MAX_ENTRIES = 500;

interface CacheEntry {
  readonly url: string;
  readonly expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

function buildCacheKey(bucket: SignedUrlBucket, path: string): string {
  return `${bucket}:${path}`;
}

export function getCachedSignedUrl(
  bucket: SignedUrlBucket,
  path: string,
  now: number = Date.now()
): string | null {
  const key = buildCacheKey(bucket, path);
  const entry = cache.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= now) {
    cache.delete(key);
    return null;
  }

  return entry.url;
}

export function setCachedSignedUrl(
  bucket: SignedUrlBucket,
  path: string,
  url: string,
  now: number = Date.now()
): void {
  if (!path || !url) return;
  const key = buildCacheKey(bucket, path);

  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= SIGNED_URL_CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }

  cache.set(key, {
    url,
    expiresAt: now + SIGNED_URL_TTL_MS,
  });
}

export function invalidateCachedSignedUrl(
  bucket: SignedUrlBucket,
  path: string | null | undefined
): void {
  if (!path) return;
  cache.delete(buildCacheKey(bucket, path));
}

export function clearSignedUrlCache(): void {
  cache.clear();
}

export function getSignedUrlCacheSize(): number {
  return cache.size;
}
