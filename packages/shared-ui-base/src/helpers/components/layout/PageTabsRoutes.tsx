import { useLayoutEffect } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import type { PageTabsConfig } from '../../../types';
import { FORBIDDEN_PATH, isStandaloneErrorPath } from '../../auth/httpAccessGate';

export { isStandaloneErrorPath };

export function fullRoutePattern(pagePathPattern: string, routePath: string) {
  return `${pagePathPattern}${routePath}`;
}

/**
 * آیا مسیر فعلی با حداقل یک روت ثبت‌شده (مثلاً پس از فیلتر نقش) تطبیق دارد؟
 * روت ایندکس `/` را همیشه مجاز می‌دانیم تا حلقهٔ ریدایرکت پیش نیاید.
 */
export function pathnameMatchesAllowedRoutes(pages: PageTabsConfig[], pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/' || normalized === '') return true;

  for (const page of pages) {
    const pageBase = (page.path_pattern || '').replace(/\/+$/, '') || '';
    const hasActiveRoute = (page.routes ?? []).some((r) => r.path && !r.disabled);
    /** لینک منو معمولاً فقط `path_pattern` است (مثلاً `/workdesk`) اما روت واقعی `/workdesk/inbox` است — پایهٔ صفحه را مجاز بدان تا `PageTabsLayout` به اولین تب هدایت کند. */
    if (pageBase && hasActiveRoute && normalized === pageBase) return true;

    for (const route of page.routes ?? []) {
      if (route.disabled) continue;
      const pattern = fullRoutePattern(page.path_pattern, route.path);
      if (matchPath({ path: pattern, end: true }, pathname)) return true;
    }
  }
  return false;
}

/**
 * پس از تغییر نقش (یا فیلتر روت‌ها)، اگر مسیر فعلی دیگر وجود نداشته باشد به `/` می‌رود
 * تا `DefaultIndexRedirect` اولین مسیر مجاز را انتخاب کند.
 */
export function RedirectWhenCurrentPathNotAllowed({ pages }: { pages: PageTabsConfig[] }) {
  const location = useLocation();
  const navigate = useNavigate();

  useLayoutEffect(() => {
    if (isStandaloneErrorPath(location.pathname)) return;
    if (pages.length === 0) {
      navigate(FORBIDDEN_PATH, { replace: true });
      return;
    }
    if (!pathnameMatchesAllowedRoutes(pages, location.pathname)) {
      navigate(FORBIDDEN_PATH, { replace: true });
    }
  }, [pages, location.pathname, navigate]);

  return null;
}
