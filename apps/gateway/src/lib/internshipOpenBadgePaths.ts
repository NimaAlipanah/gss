/**
 * استعلام/تأیید عمومی گواهی کارورزی — بدون سشن `_lsr`.
 * شامل: /open-badges ، /open-badges/inquiry ، /open-badges/v/... ، /assertions/...
 * بقیهٔ API کارورزی سشن می‌خواهد.
 * Platform Touch: whitelist گیت‌وی.
 */
const OPEN_BADGE_PATH_RE = /^\/api\/v1\/internship\/open-badges(?:\/|$)/i;
/** اگر getFullPath فقط suffix بعد از mount `/api/v1` را بدهد. */
const OPEN_BADGE_MOUNTED_RE = /^\/internship\/open-badges(?:\/|$)/i;

export function isPublicInternshipOpenBadgePath(fullPath: string): boolean {
  const path = String(fullPath || '').split('?')[0] || '';
  if (!path) return false;
  return OPEN_BADGE_PATH_RE.test(path) || OPEN_BADGE_MOUNTED_RE.test(path);
}
