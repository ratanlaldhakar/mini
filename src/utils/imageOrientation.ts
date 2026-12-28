'use client';

import { useState, useEffect } from 'react';

export type ImageOrientation = 'portrait' | 'landscape' | 'square';

export interface OrientationInfo {
  width: number;
  height: number;
  ratio: number;
  orientation: ImageOrientation;
}

const orientationCache = new Map<string, OrientationInfo>();

export function classifyRatio(ratio: number): ImageOrientation {
  if (ratio < 0.88) return 'portrait';
  if (ratio > 1.15) return 'landscape';
  return 'square';
}

/**
 * Loads an image once (browser honors EXIF Orientation automatically)
 * and caches its real aspect ratio + classification.
 */
export function probeImageOrientation(src: string): Promise<OrientationInfo> {
  const cached = orientationCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = () => {
      const w = img.naturalWidth || 4;
      const h = img.naturalHeight || 3;
      const ratio = w / h;
      const info: OrientationInfo = {
        width: w,
        height: h,
        ratio,
        orientation: classifyRatio(ratio),
      };
      orientationCache.set(src, info);
      resolve(info);
    };
    img.onerror = () => {
      resolve({ width: 4, height: 3, ratio: 4 / 3, orientation: 'landscape' });
    };
    img.src = src;
  });
}

export function useImageOrientation(src: string | null | undefined): OrientationInfo | null {
  const [info, setInfo] = useState<OrientationInfo | null>(() =>
    src ? orientationCache.get(src) || null : null
  );

  useEffect(() => {
    if (!src) {
      setInfo(null);
      return;
    }
    const cached = orientationCache.get(src);
    if (cached) {
      setInfo(cached);
      return;
    }
    let active = true;
    probeImageOrientation(src).then((res) => {
      if (active) setInfo(res);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return info;
}

/**
 * Batch-probes a list of image URLs in parallel and returns a map of url -> OrientationInfo.
 */
export async function probeOrientationsMap(
  urls: (string | null | undefined)[]
): Promise<Record<string, OrientationInfo>> {
  const unique = Array.from(new Set(urls.filter((u): u is string => Boolean(u))));
  const results = await Promise.all(
    unique.map(async (u) => [u, await probeImageOrientation(u)] as const)
  );
  const map: Record<string, OrientationInfo> = {};
  for (const [url, info] of results) {
    map[url] = info;
  }
  return map;
}
