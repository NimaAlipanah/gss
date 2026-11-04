import { useEffect, useMemo, useRef } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { PageTabsLayoutProps } from '../../../types';
import { useAuth, findMatchingRoute, buildNavigatePath } from '../../../helpers';


export function PageTabsLayoutFactory({
  BaseBox,
  BaseTypography,
  Tabs,
  Tab,
}: {
  BaseBox: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  Tabs: React.ComponentType<any>;
  Tab: React.ComponentType<any>;
}) {
  return function PageTabsLayout({ page, noAccessMessage = 'هیچ تب مجازی برای نقش شما تعریف نشده است.' }: PageTabsLayoutProps) {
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
    <BaseBox>
      <BaseTypography variant="h6" sx={{ mb: 2 }}>
        {page.title}
      </BaseTypography>
      {visibleTabs.length === 0 ? (
        <BaseTypography color="text.secondary">{noAccessMessage}</BaseTypography>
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
    </BaseBox>
  );
  };
}
