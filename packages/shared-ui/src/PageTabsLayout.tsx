import { ReactNode, useEffect, useMemo, useRef } from 'react';
import { matchPath, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from './AuthGuard';
import { Tabs, Tab } from './Tabs';
import { Box, Typography } from '@mui/material';


export type FrontendSpec = {
  version: number;
  exportedAt: string;
  frontend: {
    slug: string;
    name: string;
    title: string | null;
    description: string | null;
    base_url: string;
    pages: PageTabsConfig[];
  }
}

export type PageTabsRoute = {
  name?: string;
  path: string;
  title?: string | null;
  sort_order?: number;
  element?: ReactNode;
  tabView?: boolean;
  function_type?: string;
  /**
   * اگر ست باشد، فقط کاربرانی این مسیر را می‌بینند که حداقل یکی از این نقش‌ها را در `user.roles` دارند.
   * اگر خالی باشد، از `allowed_roles` سطح صفحه ارث می‌برد.
   */
  allowed_roles?: string[];
  /** اگر true باشد، این مسیر در لیست تب‌ها نمایش داده نمی‌شود. */
  disabled?: boolean;
  /** وقتی به این تب (با پارام، مثل `/:slug`) می‌رویم و از `useParams` مقدار نداریم، این مسیر نسبی بعد از `path_pattern` استفاده می‌شود؛ مثلا `"/iam"`. */
  // navigateFallbackPath?: string;
  meta?: {
    components?: {
      id: string;
      kind: string;
      name: string;
      label?: string;
      sort_order: number;
    }[];
  } | null;
};

export type PageTabsConfig = {
  name: string;
  disabled?: boolean;
  /**
   * اگر ست باشد، کل صفحه (همهٔ مسیرهایش) فقط برای کاربرانی که حداقل یکی از این نقش‌ها را دارند قابل دسترس است.
   * نوتیشن کامل نقش IAM مثل `apps....roles.xxx@orgPath`.
   */
  allowed_roles?: string[];
  /** اگر `false` باشد، این صفحه در منوی کناری (سایدبار) نشان داده نمی‌شود؛ مسیرها همچنان در اپ کار می‌کنند. */
  showInMenu?: boolean;
  /**
   * لایگچر snake_case فونت Material Icons (مثل `apps`، `dashboard`)؛ همان `muiMaterialIcon` در اسکیمای فرانت.
   */
  menu_icon?: string;
  path_pattern: string;
  title: string;
  description: string | null;
  sort_order: number;
  icon?: ReactNode;
  routes: PageTabsRoute[];
};

export type PageTabsLayoutProps = {
  page: PageTabsConfig;
  noAccessMessage?: ReactNode;
};

function routePattern(pathPattern: string, routePath: string) {
  return `${pathPattern}${routePath}`;
}

function findMatchingRoute(page: PageTabsConfig, pathname: string, routes: PageTabsRoute[]): PageTabsRoute | undefined {
  let best: PageTabsRoute | undefined;
  let bestScore = -1;
  for (const route of routes) {
    const pattern = routePattern(page.path_pattern, route.path);
    const m = matchPath({ path: pattern, end: true }, pathname);
    if (m) {
      const score = pattern.length;
      if (score > bestScore) {
        bestScore = score;
        best = route;
      }
    }
  }
  return best;
}


function buildNavigatePath(
  page: PageTabsConfig,
  routeSuffix: string,
  pathname: string,
  paramsFromHooks: Record<string, string | undefined>,
  allRoutes: PageTabsRoute[],
): string {
  const pattern = routePattern(page.path_pattern, routeSuffix);
  if (!/:[^/]+/.test(routeSuffix)) return pattern;

  let result = pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, key) => {
    const v = paramsFromHooks[key];
    if (v != null && v !== '') return encodeURIComponent(v);
    return `:${key}`;
  });
  if (!/:[^/]+/.test(result)) return result;

  for (const r of allRoutes) {
    const m = matchPath({ path: routePattern(page.path_pattern, r.path), end: true }, pathname);
    if (!m?.params) continue;
    const filled = pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, key) => {
      const v = m.params![key];
      if (v != null && v !== '') return encodeURIComponent(String(v));
      return `:${key}`;
    });
    if (!/:[^/]+/.test(filled)) return filled;
  }

  return page.path_pattern.replace(/\/+$/, '') || '/';
}

export function PageTabsLayout({ page, noAccessMessage = 'هیچ تب مجازی برای نقش شما تعریف نشده است.' }: PageTabsLayoutProps) {
  // پشتیبانی از مسیر پایه (مثلاً `/settings`) بدون segment اضافه بعد از آن.
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const paramsRef = useRef(params);
  paramsRef.current = params;
  // useMatch().pathname فقط بخش match شده را می‌دهد (مثلا `/role-build-settings`)،
  // اما منطق تب‌ها به مسیر کامل فعلی (مثلا `/role-build-settings/apps`) نیاز دارد.
  const currentRoute = location.pathname;
  const { hasSectionAccess } = useAuth();



  /** همهٔ روت‌های این صفحه که کاربر به آن‌ها دسترسی دارد (لیست، فرم استعلام، … و تب‌ها). */
  const accessibleRoutes = useMemo(
    () =>
      page.routes
        .filter((route) => route.path && !route.disabled)
        .filter((route) => hasSectionAccess(`${page.path_pattern}${route.path}`)),
    [hasSectionAccess, page.path_pattern, page.routes]
  );

  const visibleTabs = useMemo(
    () => accessibleRoutes.filter((route) => route.tabView),
    [accessibleRoutes]
  );




  const selectedTabSuffix = useMemo(() => {
    if (!currentRoute || !visibleTabs.length) return '';
    return findMatchingRoute(page, currentRoute, visibleTabs)?.path ?? '';
  }, [currentRoute, page, visibleTabs]);

  useEffect(() => {
    // اگر `tabView` تعریف نشده، این layout فقط باید <Outlet /> را نمایش دهد
    // و نباید برای یک «تب مجازی» Navigation اتوماتیک انجام دهد.
    if (!currentRoute || !visibleTabs.length) return;
    if (findMatchingRoute(page, currentRoute, accessibleRoutes)) return;
    const first = visibleTabs[0];
    navigate(buildNavigatePath(page, first.path, currentRoute, paramsRef.current, page.routes), { replace: true });
  }, [currentRoute, navigate, page, visibleTabs, accessibleRoutes]);

  if (!currentRoute || page.disabled) return null;
  if (visibleTabs.length === 0 || !visibleTabs.find((route) => route.path === selectedTabSuffix)) return <Outlet />;

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        {page.title}
      </Typography>
      {visibleTabs.length === 0 ? (
        <Typography color="text.secondary">{noAccessMessage}</Typography>
      ) : (
        <>
          <Tabs
            value={selectedTabSuffix || visibleTabs[0]?.path}
            onChange={(tabId: string | number) =>
              navigate(buildNavigatePath(page, String(tabId), currentRoute, params, page.routes), { replace: true })
            }
            sx={{ mb: 2 }}
          >
            {visibleTabs.map((route) => (
              <Tab
                key={route.path}
                value={route.path}
                label={route.title}
                {...{ 'data-spa-path': `${page.path_pattern}${route.path}` }}
              />
            ))}
          </Tabs>
          <Outlet />
        </>
      )}
    </Box>
  );
}
