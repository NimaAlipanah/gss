/**
 * پنل صدور گواهی را داخل صفحه ثبت نمرات (legacy) mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { queryClient } from '../lib/queryClient';
import { ManagerGradeCertificateInlinePanel } from '../pages/ManagerGradeCertificateInlinePanel';
import { getOrCreateEmbedRoot, releaseEmbedRoot, unmountAllEmbedRoots } from './embedRootUtils';

const ROOT_CLASS = 'internship-grade-certificate-embed-root';
const RESYNC_EVENT = 'internship:grade-certificate-resync';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';

type HostMeta = {
  classId: string;
  title: string;
  subtitle: string;
};

function readHostMeta(host: HTMLElement): HostMeta {
  return {
    classId: String(host.getAttribute('data-class-id') || '').trim(),
    title: String(host.getAttribute('data-class-title') || '').trim(),
    subtitle: String(host.getAttribute('data-class-subtitle') || '').trim(),
  };
}

function metaKey(meta: HostMeta): string {
  return [meta.classId, meta.title, meta.subtitle].join('\u0001');
}

export function GradeCertificateInlineEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const lastMetaRef = useRef<Map<HTMLElement, string>>(new Map());

  useEffect(() => {
    if (!auth) return undefined;

    let resyncTimer: ReturnType<typeof setTimeout> | null = null;

    const renderHost = (host: HTMLElement, meta: HostMeta) => {
      const currentAuth = authRef.current;
      if (!currentAuth || !meta.classId) {
        const root = rootsRef.current.get(host);
        if (root) {
          try {
            root.render(null);
          } catch {
            /* noop */
          }
        }
        return;
      }

      const root = getOrCreateEmbedRoot(host);
      rootsRef.current.set(host, root);
      root.render(
        <QueryClientProvider client={queryClient}>
          <ThemeProvider storageKey="internship-theme" defaultMode="light">
            <AuthContext.Provider value={currentAuth}>
              <ManagerGradeCertificateInlinePanel
                operationalClassId={meta.classId}
                classTitle={meta.title || undefined}
                classSubtitle={meta.subtitle || undefined}
                embedded
              />
            </AuthContext.Provider>
          </ThemeProvider>
        </QueryClientProvider>,
      );
    };

    const sync = () => {
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);
      const seen = new Set<HTMLElement>();

      hosts.forEach((host) => {
        seen.add(host);
        const meta = readHostMeta(host);
        const key = metaKey(meta);
        if (lastMetaRef.current.get(host) === key && rootsRef.current.has(host)) {
          return;
        }
        lastMetaRef.current.set(host, key);
        renderHost(host, meta);
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          lastMetaRef.current.delete(host);
          rootsRef.current.delete(host);
          releaseEmbedRoot(host, root);
        }
      });
    };

    const scheduleSync = () => {
      if (resyncTimer) clearTimeout(resyncTimer);
      resyncTimer = setTimeout(() => {
        resyncTimer = null;
        sync();
      }, 32);
    };

    sync();
    window.addEventListener('hashchange', scheduleSync);
    window.addEventListener(LEGACY_SESSION_READY_EVENT, scheduleSync);
    window.addEventListener(RESYNC_EVENT, scheduleSync);

    return () => {
      if (resyncTimer) clearTimeout(resyncTimer);
      window.removeEventListener('hashchange', scheduleSync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, scheduleSync);
      window.removeEventListener(RESYNC_EVENT, scheduleSync);
      unmountAllEmbedRoots(rootsRef.current);
      lastMetaRef.current.clear();
    };
  }, [!!auth]);

  const authUserId = auth?.user?.id ?? null;
  const authActiveRole = auth?.activeRole ?? null;

  useEffect(() => {
    if (!auth) return;
    rootsRef.current.forEach((root, host) => {
      const meta = readHostMeta(host);
      if (!meta.classId) return;
      root.render(
        <QueryClientProvider client={queryClient}>
          <ThemeProvider storageKey="internship-theme" defaultMode="light">
            <AuthContext.Provider value={auth}>
              <ManagerGradeCertificateInlinePanel
                operationalClassId={meta.classId}
                classTitle={meta.title || undefined}
                classSubtitle={meta.subtitle || undefined}
                embedded
              />
            </AuthContext.Provider>
          </ThemeProvider>
        </QueryClientProvider>,
      );
      lastMetaRef.current.set(host, metaKey(meta));
    });
  }, [auth, authUserId, authActiveRole]);

  return null;
}

export function notifyGradeCertificateEmbedResync() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(RESYNC_EVENT));
}
