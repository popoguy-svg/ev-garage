import { useEffect, useMemo } from 'react';
import type { PhotoRecord } from '../domain/types';

export function usePhotoUrls(photos: PhotoRecord[]): Record<string, string> {
  const urls = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of photos) {
      map[p.id] = URL.createObjectURL(p.blob);
    }
    return map;
  }, [photos]);

  useEffect(() => {
    return () => {
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [urls]);

  return urls;
}
