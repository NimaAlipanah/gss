/** Session identity shape used by AuthProvider bootstrap (keep free of React / api imports). */
export interface SessionUserLite {
  id: string;
  username: string;
  fullName: string;
  role: string;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
  orgUnit: string | null;
  roles?: string[];
  activeRole?: string | null;
  unread?: number;
}

/** SSO برنده است؛ mock فقط وقتی DEV+token محلی و SSO خالی/خطا. */
export function resolveSessionUser(opts: {
  ssoUser: SessionUserLite | null;
  ssoOk: boolean;
  mockEnabled: boolean;
  mockToken: string | null;
  mockUser: SessionUserLite | null;
}): SessionUserLite | null {
  if (opts.ssoOk && opts.ssoUser) return opts.ssoUser;
  if (opts.mockEnabled && opts.mockToken && opts.mockUser) return opts.mockUser;
  return null;
}

/**
 * وقتی SSO authoritative است، JWT دمو در sessionStorage باید پاک شود
 * تا `api()` دیگر Bearer کهنه نفرستد (وگرنه BE در AUTH_MODE=mock همان JWT را بر Gateway ترجیح می‌دهد).
 */
export function shouldClearMockTokenAfterSso(opts: {
  ssoOk: boolean;
  ssoUser: SessionUserLite | null;
}): boolean {
  return Boolean(opts.ssoOk && opts.ssoUser);
}
