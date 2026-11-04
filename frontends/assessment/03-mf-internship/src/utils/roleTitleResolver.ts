import { APP_NAME, SSO_API_BASE } from '../api/config';

/** عنوان IAM که فقط ASCII/slug است — از نگاشت فارسی استاتیک استفاده می‌شود. */
export function isWeakEnglishRoleTitle(title: string | null | undefined): boolean {
  const t = String(title ?? '').trim();
  if (!t) return true;
  return /^[\x00-\x7F0-9\s._-]+$/.test(t);
}

/**
 * عنوان نقش‌ها از SSO app-roles (enriched با IAM) و در صورت نیاز paginate روی /iam/roles.
 * کلید خروجی = branch کامل قبل از @ (مثل apps.internship.roles.region-expert).
 */
export async function fetchRoleTitlesBySpecs(
  specs: string[],
  appName = APP_NAME,
): Promise<Record<string, string>> {
  const needed = new Set(specs.map((s) => String(s || '').trim()).filter(Boolean));
  if (needed.size === 0) return {};

  const merged: Record<string, string> = {};

  try {
    const res = await fetch(`${SSO_API_BASE}/app-roles/${encodeURIComponent(appName)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as
      | { roles?: Array<{ name?: unknown; title?: unknown }>; data?: Array<{ name?: unknown; title?: unknown }> }
      | null;
    const rows = Array.isArray(json?.roles) ? json.roles : Array.isArray(json?.data) ? json.data : [];
    if (res.ok) {
      for (const row of rows) {
        const name = String(row?.name ?? '').trim();
        const title = String(row?.title ?? '').trim();
        if (!name || !title) continue;
        const branch = name.includes('@') ? name.split('@')[0]!.trim() : name;
        if (!needed.has(branch)) continue;
        merged[branch] = title;
      }
    }
  } catch {
    // fall through to IAM
  }

  if (Object.keys(merged).length < needed.size) {
    let offset = 0;
    const limit = 100;
    for (let page = 0; page < 20; page += 1) {
      try {
        const iamRes = await fetch(`/api/v1/iam/roles?limit=${limit}&offset=${offset}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const iamJson = (await iamRes.json().catch(() => null)) as
          | { data?: Array<{ name?: unknown; title?: unknown }> }
          | null;
        if (!iamRes.ok || !Array.isArray(iamJson?.data)) break;
        for (const row of iamJson.data) {
          const name = String(row?.name ?? '').trim();
          const title = String(row?.title ?? '').trim();
          if (!name || !title || merged[name]) continue;
          const branch = name.includes('@') ? name.split('@')[0]!.trim() : name;
          if (!needed.has(branch)) continue;
          merged[branch] = title;
        }
        if (Object.keys(merged).length >= needed.size) break;
        if (iamJson.data.length < limit) break;
        offset += limit;
      } catch {
        break;
      }
    }
  }

  return merged;
}
