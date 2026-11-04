/**
 * صفحات گواهی (هنرجو + مدیر) را در اسلات legacy mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { queryClient } from '../lib/queryClient';
import { ManagerCertificateIssuePage } from '../pages/ManagerCertificateIssuePage';
import { StudentCertificatePage } from '../pages/StudentCertificatePage';
import { getLegacyRouteFromHash } from '../utils/legacyHashRoute';
import { getOrCreateEmbedRoot, releaseEmbedRoot, scheduleRootUnmount } from './embedRootUtils';

const EMBED_ROOT_ID = 'internship-certificate-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';
const RETRY_MS = 50;
const MAX_RETRIES = 100;

type EmbedPage = 'certificate' | 'certificate-issue';

function resolveEmbedPage(route: string): EmbedPage | null {
  if (route === 'certificate') return 'certificate';
  if (route === 'certificate-issue') return 'certificate-issue';
  return null;
}

function EmbedPageView({ page }: { page: EmbedPage }) {
  if (page === 'certificate-issue') return <ManagerCertificateIssuePage />;
  return <StudentCertificatePage />;
}

export function InternshipCertificateEmbedController() {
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
