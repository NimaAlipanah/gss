import type { InternshipGuideItem } from '../api/hqRuntime';

export function legacyRouteFromHash(): string {
  if (typeof window === 'undefined') return 'dashboard';
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return 'dashboard';
  return hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
}

export function guidesForLegacyPage(
  guides: InternshipGuideItem[],
  route: string,
  roleKey: string | null | undefined,
): InternshipGuideItem[] {
  return (Array.isArray(guides) ? guides : []).filter((g) => {
    if (!g?.enabled) return false;
    const placement = g.placement || { surface: 'legacy_page' };
    if (placement.surface && placement.surface !== 'legacy_page') return false;
    const routeMatch = !placement.route || placement.route === route;
    const roleMatch = !placement.role || placement.role === roleKey;
    return routeMatch && roleMatch;
  });
}
