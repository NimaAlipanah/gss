/**
 * HQ صفحات React (MUI) را در اسلات legacy با createRoot جدا mount می‌کند
 * تا از خطای removeChild هنگام unmount پرتال‌های MUI در درخت legacy جلوگیری شود.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ForbiddenPage, ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { env } from '../env';
import { queryClient } from '../lib/queryClient';
import { HqImpersonationPage } from '../pages/hq/HqImpersonationPage';
import { HqInternshipRoleAccessPage } from '../pages/hq/HqInternshipRoleAccessPage';
import { HqInternshipRuntimePoliciesPage } from '../pages/hq/HqInternshipRuntimePoliciesPage';
import { HqInternshipUsersManagementPage } from '../pages/hq/HqInternshipUsersManagementPage';
import { HqInternshipResetShellPage } from '../pages/hq/HqInternshipResetShellPage';
import { HqInternshipAnalyticsShellPage } from '../pages/hq/HqInternshipAnalyticsShellPage';
import { PermitMonitoringDashboardPage } from '../pages/hq/PermitMonitoringDashboardPage';
import { InternshipPermitVerifyPage } from '../pages/hq/InternshipPermitVerifyPage';
import {
  getLegacyRouteFromHash,
  HQ_ANALYTICS_HASH_ROUTE,
  HQ_IMPERSONATE_HASH_ROUTE,
  HQ_MONITORING_HASH_ROUTE,
  HQ_PERMIT_VERIFY_HASH_ROUTE,
  HQ_RESET_HASH_ROUTE,
  HQ_RUNTIME_HASH_ROUTE,
  HQ_USERS_HASH_ROUTE,
} from '../utils/legacyHashRoute';
import { getOrCreateEmbedRoot, releaseEmbedRoot, scheduleRootUnmount } from './embedRootUtils';

const EMBED_ROOT_ID = 'internship-hq-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';
const RETRY_MS = 50;
const MAX_RETRIES = 100;

const HQ_ROLE_ACCESS_HASH_ROUTE = 'workflows/hq-role-access';

type EmbedPage = 'runtime' | 'impersonate' | 'role-access' | 'users' | 'reset' | 'analytics' | 'monitoring' | 'permit-verify';

function resolveEmbedPage(route: string): EmbedPage | null {
  if (route === HQ_RUNTIME_HASH_ROUTE) return 'runtime';
  if (route === HQ_IMPERSONATE_HASH_ROUTE) return 'impersonate';
  if (route === HQ_ROLE_ACCESS_HASH_ROUTE) return 'role-access';
  if (route === HQ_USERS_HASH_ROUTE) return 'users';
  if (route === HQ_RESET_HASH_ROUTE) return 'reset';
  if (route === HQ_ANALYTICS_HASH_ROUTE) return 'analytics';
  if (route === HQ_MONITORING_HASH_ROUTE) return 'monitoring';
  if (route === HQ_PERMIT_VERIFY_HASH_ROUTE) return 'permit-verify';
  return null;
}

function legacyUserIsAppManager(): boolean {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { __isAppManager?: boolean } } } };
  };
  return Boolean(w.__INTERNSHIP__?.Store?.get?.()?.currentUser?.__isAppManager);
}

const internshipHomeHref = `${env.APP_BASENAME.replace(/\/+$/, '')}/`;

function AccessDenied() {
  return (
    <ForbiddenPage
      homeHref={internshipHomeHref}
      message="این بخش فقط برای مدیر اپ سامانه کارورزی در دسترس است."
    />
  );
}

function EmbedPageView({ page }: { page: EmbedPage }) {
  if (page === 'users') return <HqInternshipUsersManagementPage />;
  if (page === 'analytics') return <HqInternshipAnalyticsShellPage />;
  if (page === 'monitoring') return <PermitMonitoringDashboardPage />;
  if (page === 'permit-verify') return <InternshipPermitVerifyPage />;
  if (!legacyUserIsAppManager()) return <AccessDenied />;
  if (page === 'runtime') return <HqInternshipRuntimePoliciesPage />;
  if (page === 'role-access') return <HqInternshipRoleAccessPage />;
  if (page === 'reset') return <HqInternshipResetShellPage />;
  return <HqImpersonationPage />;
}

export function HqEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const reactRootRef = useRef<Root | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const lastSyncedRef = useRef<{ page: EmbedPage | null; host: HTMLElement | null }>({
    page: null,
    host: null,
  });

  useEffect(() => {
    if (!auth) return undefined;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let resyncTimer: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;

    const unmountRoot = () => {
      const host = hostRef.current;
      const root = reactRootRef.current;
      reactRootRef.current = null;
      hostRef.current = null;
      if (host && root) {
        releaseEmbedRoot(host, root);
      } else {
        scheduleRootUnmount(root);
      }
    };

    const clearRootContent = () => {
      try {
        reactRootRef.current?.render(null);
      } catch {
        /* noop */
      }
    };

    const renderPage = (page: EmbedPage) => {
      const currentAuth = authRef.current;
      if (!reactRootRef.current || !currentAuth) return;
      reactRootRef.current.render(
        <QueryClientProvider client={queryClient}>
          <ThemeProvider storageKey="internship-theme" defaultMode="light">
            <AuthContext.Provider value={currentAuth}>
              <EmbedPageView page={page} />
            </AuthContext.Provider>
          </ThemeProvider>
        </QueryClientProvider>,
      );
    };

    const scheduleRetry = () => {
      if (cancelled || retryTimer || retryCount >= MAX_RETRIES) return;
      retryCount += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        sync();
      }, RETRY_MS);
    };

    const sync = () => {
      if (cancelled) return;

      const page = resolveEmbedPage(getLegacyRouteFromHash());
      const host = document.getElementById(EMBED_ROOT_ID);

      if (!page) {
        retryCount = 0;
        if (lastSyncedRef.current.page != null) {
          lastSyncedRef.current = { page: null, host: null };
          clearRootContent();
        }
        return;
      }

      if (!host) {
        if (lastSyncedRef.current.page != null) {
          lastSyncedRef.current = { page: null, host: null };
          clearRootContent();
        }
        scheduleRetry();
        return;
      }

      retryCount = 0;

      if (hostRef.current !== host) {
        const prevHost = hostRef.current;
        const prevRoot = reactRootRef.current;
        hostRef.current = host;
        reactRootRef.current = getOrCreateEmbedRoot(host);
        if (prevHost && prevRoot) {
          releaseEmbedRoot(prevHost, prevRoot);
        }
      }

      if (lastSyncedRef.current.page === page && lastSyncedRef.current.host === host) {
        return;
      }
      lastSyncedRef.current = { page, host };
      renderPage(page);
    };

    const onResync = () => {
      retryCount = 0;
      if (resyncTimer) clearTimeout(resyncTimer);
      resyncTimer = setTimeout(() => {
        resyncTimer = null;
        if (!cancelled) sync();
      }, 32);
    };

    sync();

    window.addEventListener('hashchange', onResync);
    window.addEventListener(LEGACY_SESSION_READY_EVENT, onResync);

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (resyncTimer) clearTimeout(resyncTimer);
      window.removeEventListener('hashchange', onResync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, onResync);
      lastSyncedRef.current = { page: null, host: null };
      unmountRoot();
    };
  }, [!!auth]);

  const authUserId = auth?.user?.id ?? null;
  const authActiveRole = auth?.activeRole ?? null;
  const authLoading = auth?.loading ?? false;

  useEffect(() => {
    if (!auth || authLoading) return;
    const page = resolveEmbedPage(getLegacyRouteFromHash());
    if (!page || !reactRootRef.current) return;
    const currentAuth = authRef.current;
    if (!currentAuth) return;
    lastSyncedRef.current = {
      page,
      host: hostRef.current,
    };
    reactRootRef.current.render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider storageKey="internship-theme" defaultMode="light">
          <AuthContext.Provider value={currentAuth}>
            <EmbedPageView page={page} />
          </AuthContext.Provider>
        </ThemeProvider>
      </QueryClientProvider>,
    );
  }, [authUserId, authActiveRole, authLoading]);

  return null;
}
