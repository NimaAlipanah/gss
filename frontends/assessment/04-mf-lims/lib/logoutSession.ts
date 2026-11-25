/**
 * LIMS logout: wipe local mock JWT + end Gateway/SSO cookie session (`_lsr`).
 * Same SSO path as internship Shell: POST /api/v1/sso/logout with credentials:include.
 * Idempotent if already logged out (SSO 401 ignored).
 */

export type LogoutSessionDeps = {
  getToken: () => string | null;
  clearSession: () => void;
  ssoLogoutUrl: string;
  /** Optional mock/local product logout (Bearer). */
  localLogoutUrl?: string;
  fetchImpl?: typeof fetch;
};

export async function logoutSession(deps: LogoutSessionDeps): Promise<{
  clearedLocal: boolean;
  ssoRequested: boolean;
  localRequested: boolean;
}> {
  const token = deps.getToken();
  const fetchFn = deps.fetchImpl ?? fetch;
  deps.clearSession();

  const jobs: Promise<unknown>[] = [];
  let localRequested = false;
  if (token && deps.localLogoutUrl) {
    localRequested = true;
    jobs.push(
      fetchFn(deps.localLogoutUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
        keepalive: true,
      }).catch(() => undefined),
    );
  }
  jobs.push(
    fetchFn(deps.ssoLogoutUrl, {
      method: "POST",
      credentials: "include",
      keepalive: true,
    }).catch(() => undefined),
  );
  await Promise.all(jobs);
  return { clearedLocal: true, ssoRequested: true, localRequested };
}
