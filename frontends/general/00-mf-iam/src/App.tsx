import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthGuard, ThemeProvider, FrontendInspector, PageTabsRoutes, PageTabsConfig, PageTabsRoute } from '@integrated-systems/shared-ui';
import { Layout } from './Layout';
import { env } from './env';
import { RulesPage } from './pages/RulesPage';
import { RolesPage } from './pages/RolesPage';
import { GatewayApisPage } from './pages/GatewayApisPage';
import { PathPatternsPage } from './pages/PathPatternsPage';
import { UsersPage } from './pages/UsersPage';
import { PendingProfileRequestsPage } from './pages/PendingProfileRequestsPage';
import { ProfileAssignAuditPage } from './pages/ProfileAssignAuditPage';
import { FrontendSpecPage } from './pages/FrontendSpecPage';
import { FrontendSectionsPermissions } from './pages/FrontendSectionsPermissions';
import { IamAppsPage } from './pages/IamAppsPage';
import { IamPackagesPage } from './pages/IamPackagesPage';
import { IamRoleNamesPage } from './pages/IamRoleNamesPage';
import { IamOrganPathsPage } from './pages/IamOrganPathsPage';
import { IamTagsPage } from './pages/IamTagsPage';
import { PersonProfileAssignDirect } from './pages/PersonProfileAssignDirect';
import { PersonProfileAssignProfiles } from './pages/PersonProfileAssignProfiles';
import { PersonProfileAssignRequests } from './pages/PersonProfileAssignRequests';
import RuleIcon from '@mui/icons-material/Rule';
import BadgeIcon from '@mui/icons-material/Badge';
import ApiIcon from '@mui/icons-material/Api';
import PeopleIcon from '@mui/icons-material/People';
import RouteIcon from '@mui/icons-material/Route';
import AppsIcon from '@mui/icons-material/Apps';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import HistoryIcon from '@mui/icons-material/History';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import { APP_SPEC } from './app.spec';

const { SHELL_ORIGIN } = env;
const routeElementsRegistry: Record<string, ReactNode> = {
  '/role-build-settings/apps': <IamAppsPage />,
  '/role-build-settings/packages': <IamPackagesPage />,
  '/role-build-settings/role-names': <IamRoleNamesPage />,
  '/role-build-settings/organ-paths': <IamOrganPathsPage />,
  '/role-build-settings/tags': <IamTagsPage />,
  '/role-build-settings': <Navigate to="/role-build-settings/apps" replace />,
  '/roles': <RolesPage />,
  '/rules': <RulesPage />,
  '/path-patterns': <PathPatternsPage />,
  '/gateway-apis': <GatewayApisPage />,
  '/users': <UsersPage />,
  '/person-profile-assign/direct': <PersonProfileAssignDirect />,
  '/person-profile-assign/profiles': <PersonProfileAssignProfiles />,
  '/person-profile-assign/requests': <PersonProfileAssignRequests />,
  '/person-profile-assign': <Navigate to="/person-profile-assign/direct" replace />,
  '/person-profile-pending': <PendingProfileRequestsPage />,
  '/profile-assign-audit': <ProfileAssignAuditPage />,
  '/frontend-spec': <FrontendSpecPage />,
  '/frontend-spec/:slug': <FrontendSectionsPermissions />,
}

const pagesIconsRegistry: Record<string, ReactNode> = {
  '/role-build-settings': <AppsIcon />,
  '/roles': <BadgeIcon />,
  '/rules': <RuleIcon />,
  '/path-patterns': <RouteIcon />,
  '/gateway-apis': <ApiIcon />,
  '/users': <PeopleIcon />,
  '/person-profile-assign': <PersonAddIcon />,
  '/person-profile-pending': <PendingActionsIcon />,
  '/profile-assign-audit': <HistoryIcon />,
  '/frontend-spec': <ViewModuleIcon />,
}


const pagesRoutesComponents: PageTabsConfig[] = APP_SPEC.frontend.pages.map((page) => ({
  ...page,
  icon: pagesIconsRegistry[page.path_pattern as keyof typeof pagesIconsRegistry],
  routes: page.routes.map((route: PageTabsRoute) => ({
    ...route,
    element: routeElementsRegistry[`${page.path_pattern}${route.path}`.replace(/\/+$/, '') as keyof typeof routeElementsRegistry],
  })),
}));


const sidebarPagesRoutesComponents: PageTabsConfig[] = pagesRoutesComponents
  .filter((p) => !p.disabled && p.showInMenu !== false)
  .sort((a, b) => a.sort_order - b.sort_order);



function IamFrontendInspector() {
  const { pathname } = useLocation();
  const base = APP_SPEC.frontend.base_url.replace(/\/+$/, '');
  const fullPath = `${base}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
  return (
    <FrontendInspector
      frontendSlug={APP_SPEC.frontend.slug}
      appBasename={APP_SPEC.frontend.base_url}
      currentPathname={fullPath}
    />
  );
}

export default function App() {
  const loginHref = `${SHELL_ORIGIN}/login?returnUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '/iam')}`;
  return (
    <ThemeProvider>
      <AuthGuard navItems={sidebarPagesRoutesComponents} env={env} loginHref={loginHref} loginMessage="برای مدیریت دسترسی وارد شوید.">
        <PageTabsRoutes pages={pagesRoutesComponents} layout={<Layout />} />
        <IamFrontendInspector />
      </AuthGuard>
    </ThemeProvider>
  );
}
