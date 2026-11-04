/**
 * Partner / machine-to-machine API surface (ESP entry via Gateway).
 *
 * Convention (all product services):
 *   /api/v1/<service-key>/partner/...
 *
 * Examples:
 *   /api/v1/student-pre-registration/partner/auth/token
 *   /api/v1/student-pre-registration/partner/finalized-for-classification
 *   /api/v1/internship/partner/...   (future)
 *
 * These paths skip SSO user session at Gateway; the upstream service
 * validates its own partner Bearer token + scopes.
 */

const PARTNER_API_PATH_RE = /^\/api\/v1\/[a-z0-9-]+\/partner(?:\/|$)/i;

export function isPartnerApiPublicPath(fullPath: string): boolean {
  const pathOnly = String(fullPath || '').split('?')[0] || '';
  return PARTNER_API_PATH_RE.test(pathOnly);
}
