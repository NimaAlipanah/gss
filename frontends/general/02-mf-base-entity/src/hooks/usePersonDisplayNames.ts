import { useEffect, useState } from 'react';
import { baseEntityApi } from '../api/client';

const cache = new Map<string, string>();

async function fetchDisplayNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return new Map();
  const missing = unique.filter((id) => !cache.has(id));
  if (missing.length > 0) {
    try {
      const res = await baseEntityApi.getPersonDisplayNames(missing);
      const data = res.data ?? [];
      for (const row of data) {
        cache.set(row.randId, row.displayName);
      }
      for (const id of missing) {
        if (!cache.has(id)) cache.set(id, id);
      }
    } catch {
      for (const id of missing) cache.set(id, id);
    }
  }
  const result = new Map<string, string>();
  for (const id of unique) result.set(id, cache.get(id) ?? id);
  return result;
}

/**
 * برای لیست rand_idهای شخص، Map از randId به displayName برمی‌گرداند.
 * بعد از لود، کامپوننت با مقدار جدید re-render می‌شود.
 */
export function usePersonDisplayNames(randIds: string[]): Map<string, string> {
  const [map, setMap] = useState<Map<string, string>>(new Map());
  const key = randIds.filter(Boolean).sort().join(',');

  useEffect(() => {
    if (randIds.length === 0) {
      setMap(new Map());
      return;
    }
    let cancelled = false;
    fetchDisplayNames(randIds).then((m) => {
      if (!cancelled) setMap(m);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return map;
}

/**
 * یک بار نمایش‌نام‌ها را بگیرید (مثلاً بعد از لود لیست).
 */
export async function getPersonDisplayNamesMap(ids: string[]): Promise<Map<string, string>> {
  return fetchDisplayNames(ids);
}
