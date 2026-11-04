import type { PageTabsConfig } from './PageTabsLayout';
import { matchAnyOfRoles, roleBranchNotation } from './roleMatch';

const PARENT_ROLE_BRANCH = 'roles.student';

/**
 * اگر `activeRole` ست باشد، فقط همان برای تطبیق با `allowed_roles` استفاده می‌شود.
 * اگر خالی باشد (حالت والد در سوییچر شل)، فقط `roles.student` در سشن ملاک است.
 */
function rolesForAllowedCheck(
  userRoles: string[] | undefined,
  activeRole: string | null | undefined,
): string[] | undefined {
  const active = activeRole != null ? String(activeRole).trim() : '';
  if (active) return [active];
  const roles = userRoles ?? [];
  const parentRoles = roles.filter((r) => roleBranchNotation(r) === PARENT_ROLE_BRANCH);
  if (parentRoles.length > 0) return parentRoles;
  return roles;
}

/**
 * حذف صفحات/مسیرهایی که با `allowed_roles` در اسپک فرانت و نقش‌های فعلی کاربر سازگار نیستند.
 * - سطح صفحه: اگر `page.allowed_roles` ست باشد و کاربر هیچ‌کدام را نداشته باشد، کل صفحه حذف می‌شود.
 * - سطح مسیر: `effective = route.allowed_roles?.length ? route.allowed_roles : page.allowed_roles`
 */
export function filterPageTabsByRoles(
  pages: PageTabsConfig[],
  userRoles: string[] | undefined,
  activeRole?: string | null,
): PageTabsConfig[] {
  const basis = rolesForAllowedCheck(userRoles, activeRole);
  return pages
    .map((page) => {
      const pageRoles = page.allowed_roles;
      if (!matchAnyOfRoles(basis, pageRoles)) return null;
      const routes = (page.routes ?? []).filter((route) => {
        const rr = route.allowed_roles;
        const effective = rr?.length ? rr : pageRoles;
        return matchAnyOfRoles(basis, effective);
      });
      if (routes.length === 0) return null;
      return { ...page, routes };
    })
    .filter((p): p is PageTabsConfig => p != null);
}

/**
 * نقش‌های مؤثر برای یک آیتم در `meta.components`: همان قرارداد مسیر —
 * `component.allowed_roles` اگر پر باشد؛ وگرنه `route`؛ وگرنه `page`.
 */
export function effectiveAllowedRolesForComponent(
  component: { allowed_roles?: string[] },
  route: { allowed_roles?: string[] },
  page: { allowed_roles?: string[] },
): string[] | undefined {
  const cr = component.allowed_roles;
  if (cr?.length) return cr;
  const rr = route.allowed_roles;
  if (rr?.length) return rr;
  return page.allowed_roles;
}

/** آیا کامپوننت اسپک با نقش‌های فعلی کاربر (و activeRole در صورت ست بودن) سازگار است؟ */
export function isComponentAllowedForUserRoles(
  component: { allowed_roles?: string[] },
  route: { allowed_roles?: string[] },
  page: { allowed_roles?: string[] },
  userRoles: string[] | undefined,
  activeRole?: string | null,
): boolean {
  const basis = rolesForAllowedCheck(userRoles, activeRole);
  const effective = effectiveAllowedRolesForComponent(component, route, page);
  return matchAnyOfRoles(basis, effective);
}
