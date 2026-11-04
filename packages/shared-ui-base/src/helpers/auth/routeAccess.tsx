import { useMemo, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, useOptionalAuth } from './authGuard';
import { useOptionalAppErrorPages } from './appErrorPagesContext';
import { FORBIDDEN_PATH } from './httpAccessGate';
import { matchAnyOfRoles } from './roleMatch';
import type {
  ComponentAccessSpec,
  RouteAccessRule,
  DefaultIndexRedirectProps,
  PageTabsRoute,
} from '../../types';

export type RequireAccessDeniedFallback = 'forbidden-page' | 'redirect';

export type { ComponentAccessSpec, RouteAccessRule, DefaultIndexRedirectProps };

/** برای کامپوننت‌های UI که `componentAccess` اختیاری دارند (بدون تکرار منطق). */
export function useComponentAccessAllowed(componentAccess: ComponentAccessSpec | undefined) {
  const auth = useOptionalAuth();
  const hasGate = Boolean(
    componentAccess &&
      String(componentAccess.routePath || '').trim() &&
      String(componentAccess.componentName || '').trim()
  );
  const allowed =
    !hasGate || !auth
      ? true
      : auth.hasComponentAccess(componentAccess!.routePath, componentAccess!.componentName);
  return { hasGate, allowed };
}

/**
 * دسترسی سطح کامپوننت (path_full با #نام_فنی در IAM).
 * @param routePath مسیر نسبی مثل `/role-build-settings/apps`
 * @param componentName نام فنی کامپوننت (هم‌تراز با meta.components[].name در Entity-Core)
 */
export function useCanAccessComponent(routePath: string, componentName: string): boolean {
  const { hasComponentAccess } = useAuth();
  return useMemo(
    () => hasComponentAccess(routePath, componentName),
    [hasComponentAccess, routePath, componentName]
  );
}

export function RequireComponentAccess({
  componentAccess,  
  children,
  fallback = null,
}: {
  componentAccess: ComponentAccessSpec | undefined;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { routePath, componentName } = componentAccess ?? {};
  const ok = useCanAccessComponent(routePath ?? '', componentName ?? '');
  if (!ok) return <>{fallback}</>;
  return <>{children}</>;
}

export { matchAnyOfRoles } from './roleMatch';

function userHasAnyRole(userRoles: string[] | undefined, required: string[] | undefined): boolean {
  return matchAnyOfRoles(userRoles, required);
}

export function useCanAccess(rule: RouteAccessRule): boolean {
  const { user, hasSectionAccess } = useAuth();
  return useMemo(() => {
    const sectionOk = rule.sectionPath ? hasSectionAccess(rule.sectionPath) : true;
    const rolesOk = userHasAnyRole(user?.roles, rule.anyOfRoles);
    return sectionOk && rolesOk;
  }, [user?.roles, hasSectionAccess, rule.sectionPath, rule.anyOfRoles]);
}

export function RequireAccess({
  rule,
  children,
  fallbackTo = '/',
  deniedFallback = 'forbidden-page',
  deniedMessage,
}: {
  rule: RouteAccessRule;
  children: ReactNode;
  /** مسیر مطلق داخل همین اپ (با basename شِل) — فقط با `deniedFallback="redirect"` */
  fallbackTo?: string;
  /** پیش‌فرض: صفحهٔ تمام‌صفحه 403 بدون layout */
  deniedFallback?: RequireAccessDeniedFallback;
  deniedMessage?: string;
}) {
  const can = useCanAccess(rule);
  const errorPages = useOptionalAppErrorPages();
  if (!can) {
    if (deniedFallback === 'redirect') {
      return <Navigate to={fallbackTo} replace />;
    }
    const ForbiddenPage = errorPages?.ForbiddenPage;
    if (ForbiddenPage) {
      return <ForbiddenPage message={deniedMessage} />;
    }
    return <Navigate to={FORBIDDEN_PATH} replace />;
  }
  return <>{children}</>;
}

function joinPageAndRoutePath(pathPattern: string, routePath: string): string {
  return `${pathPattern}${routePath}`.replace(/\/{2,}/g, '/');
}

/** ریدایرکت صفحهٔ اصلی به اولین مسیر مجاز (path_pattern + route)، نه فقط path_pattern — تا با روت‌های ثبت‌شده و `pathnameMatchesAllowedRoutes` هم‌خوان باشد. */
export function DefaultIndexRedirect({ fallbackIfEmptyNav = '/' }: DefaultIndexRedirectProps) {
  const { navItems } = useAuth();
  const page = navItems[0];
  const route = page?.routes?.find((r: PageTabsRoute) => r.path && !r.disabled);
  const full =
    page && route ? joinPageAndRoutePath(page.path_pattern, route.path) : (fallbackIfEmptyNav || '/');
  const to = full.startsWith('/') ? full : `/${full}`;
  return <Navigate to={to} replace />;
}
