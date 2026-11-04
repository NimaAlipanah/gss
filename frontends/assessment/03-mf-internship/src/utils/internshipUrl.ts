/**
 * Canonical internship entry URL: `/internship/` + hash routes (`#/dashboard`, …).
 * Legacy SSO return paths used `/internship/dashboard` — normalize without reload.
 */
export function normalizeInternshipUrl(): void {
  if (typeof window === 'undefined') return;

  const { pathname, search, hash } = window.location;
  if (pathname === '/internship/dashboard' || pathname.startsWith('/internship/dashboard/')) {
    window.history.replaceState(null, '', `/internship/${search}${hash}`);
  }
}
