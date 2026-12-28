import { supabase } from './supabase';

const DEFAULT_SIGNED_TTL_SECONDS = 60 * 15; // 15 minutes
const REFRESH_BUFFER_MS = 60 * 1000; // Refresh 1 minute before expiry

interface CachedUrl {
  signedUrl: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CachedUrl>();

const SUPABASE_STORAGE_REGEX = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/;

export interface ParsedStorageRef {
  bucket: string;
  path: string;
}

/**
 * Extracts bucket + object path from either a full Supabase Storage URL
 * or a bucket-prefixed path (e.g. "photos/abc.jpg").
 */
export function parseStorageRef(
  rawUrlOrPath: string | null | undefined,
  defaultBucket = 'photos'
): ParsedStorageRef | null {
  if (!rawUrlOrPath) return null;
  const trimmed = rawUrlOrPath.trim();
  if (!trimmed) return null;

  const match = trimmed.match(SUPABASE_STORAGE_REGEX);
  if (match) {
    return {
      bucket: decodeURIComponent(match[1]),
      path: decodeURIComponent(match[2]),
    };
  }

  // External non-Supabase URL
  if (/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  // Bucket-prefixed relative path like "photos/folder/file.jpg"
  const knownBuckets = ['photos', 'videos', 'thumbnails', 'covers'];
  const firstSlash = trimmed.indexOf('/');
  if (firstSlash > 0) {
    const maybeBucket = trimmed.slice(0, firstSlash);
    if (knownBuckets.includes(maybeBucket)) {
      return {
        bucket: maybeBucket,
        path: trimmed.slice(firstSlash + 1),
      };
    }
  }

  return { bucket: defaultBucket, path: trimmed };
}

/**
 * Generates a short-lived signed URL for a private Supabase storage object.
 * Falls back safely to the original string if it's an external URL.
 */
export async function getSignedMediaUrl(
  rawUrlOrPath: string | null | undefined,
  defaultBucket = 'photos',
  expiresInSeconds = DEFAULT_SIGNED_TTL_SECONDS
): Promise<string | null> {
  if (!rawUrlOrPath) return null;

  const ref = parseStorageRef(rawUrlOrPath, defaultBucket);
  if (!ref) {
    // Non-Supabase external URL
    return rawUrlOrPath;
  }

  const cacheKey = `${ref.bucket}/${ref.path}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + REFRESH_BUFFER_MS) {
    return cached.signedUrl;
  }

  const { data, error } = await supabase.storage
    .from(ref.bucket)
    .createSignedUrl(ref.path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    // Public bucket fallback for logged-out visitors
    const { data: pub } = supabase.storage.from(ref.bucket).getPublicUrl(ref.path);
    return pub?.publicUrl || rawUrlOrPath;
  }

  signedUrlCache.set(cacheKey, {
    signedUrl: data.signedUrl,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  });

  return data.signedUrl;
}

/**
 * Resolves multiple storage URLs in parallel using signed URLs.
 */
export async function signMediaMap(
  urls: (string | null | undefined)[],
  defaultBucket = 'photos'
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(urls.filter((u): u is string => Boolean(u))));
  const entries = await Promise.all(
    unique.map(async (raw) => {
      const signed = await getSignedMediaUrl(raw, defaultBucket);
      return signed ? ([raw, signed] as const) : null;
    })
  );

  const map: Record<string, string> = {};
  for (const entry of entries) {
    if (entry) map[entry[0]] = entry[1];
  }
  return map;
}

export function clearSignedUrlCache() {
  signedUrlCache.clear();
}
