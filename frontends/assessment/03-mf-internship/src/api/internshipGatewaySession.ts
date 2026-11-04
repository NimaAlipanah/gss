import { AUTH_ME_URL } from './config';
import { clearInternshipSessionSnapshot, fetchInternshipSessionOrSnapshot } from './sessionSnapshot';

let warmupInflight: Promise<void> | null = null;
let warmedAt = 0;
const WARM_TTL_MS = 15_000;

/**
 * GET /me/internship نقش‌های فیلترشده را در session SSO می‌نویسد؛ Gateway همان را می‌خواند.
 * قبل از اولین دسته API کارورزی باید حتماً یک‌بار (شبکه) اجرا شود تا race 403 ندهد.
 */
export async function refreshInternshipGatewaySession(opts?: { force?: boolean }): Promise<void> {
  const force = Boolean(opts?.force);
  if (!force && warmupInflight) return warmupInflight;
  if (!force && Date.now() - warmedAt < WARM_TTL_MS) return;

  warmupInflight = (async () => {
    if (force) clearInternshipSessionSnapshot();
    await fetchInternshipSessionOrSnapshot(AUTH_ME_URL, undefined, force ? 0 : WARM_TTL_MS);
    warmedAt = Date.now();
  })().finally(() => {
    warmupInflight = null;
  });

  return warmupInflight;
}

/** بار اول یا پس از impersonation — همیشه از شبکه */
export async function ensureInternshipGatewaySessionReady(): Promise<void> {
  return refreshInternshipGatewaySession({ force: true });
}
