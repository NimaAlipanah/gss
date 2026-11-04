/**
 * کارت شناسنامهٔ مدرسه را در اسلات داشبورد مدیر mount می‌کند.
 *
 * منبع path برای نمایش/fetch:
 * 1) data-org-path روی اسلات (همان user داشبورد — رفتار پایدار شالی)
 * 2) در غیر این صورت Store session
 * اگر هر دو باشند و فرق کنند → session برنده است (ضد دستکاری DevTools).
 */
import { useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { SchoolProfileCard, type SchoolDashboardMetrics } from '../components/SchoolProfileCard';
import { queryClient } from '../lib/queryClient';
import { getOrCreateEmbedRoot, releaseEmbedRoot, unmountAllEmbedRoots } from './embedRootUtils';

const ROOT_CLASS = 'internship-school-profile-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';

type LegacyCurrentUser = {
  name?: string;
  path?: string;
  orgPath?: string;
  _orgPath?: string;
};

function readSessionUser(): LegacyCurrentUser | null {
  const w = window as unknown as {
    __INTERNSHIP__?: {
      Store?: { get?: () => { currentUser?: LegacyCurrentUser } };
    };
  };
  return w.__INTERNSHIP__?.Store?.get?.()?.currentUser ?? null;
}

function normalizePath(value: string): string {
  return value
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

function readSessionOrgPath(): string {
  const user = readSessionUser();
  return normalizePath(String(user?.path || user?.orgPath || user?._orgPath || ''));
}

/**
 * path موثر برای کارت — attribute داشبورد اولویت دارد تا اسلات خالی نماند؛
 * فقط وقتی session هم هست و با attr فرق دارد، session قفل می‌شود.
 */
function readOrgPath(host: HTMLElement): string {
  const fromAttr = normalizePath(String(host.getAttribute('data-org-path') || ''));
  const fromSession = readSessionOrgPath();
  if (fromSession && fromAttr && fromSession !== fromAttr) {
    return fromSession;
  }
  return fromAttr || fromSession;
}

function readDashboard(host: HTMLElement): SchoolDashboardMetrics {
  const fromAttr = String(host.getAttribute('data-manager-name') || '').trim();
  const fromSession = String(readSessionUser()?.name || '').trim();
  return {
    managerName: fromAttr || fromSession,
  };
}

function hostKey(host: HTMLElement): string {
  return [readOrgPath(host), readDashboard(host).managerName || ''].join('\u0001');
}

export function ManagerSchoolProfileEmbedController() {
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const lastKeyRef = useRef<Map<HTMLElement, string>>(new Map());

  useEffect(() => {
    let resyncTimer: ReturnType<typeof setTimeout> | null = null;

    const renderHost = (host: HTMLElement) => {
      const root = getOrCreateEmbedRoot(host);
      rootsRef.current.set(host, root);
      root.render(
        <QueryClientProvider client={queryClient}>
          <SchoolProfileCard orgPath={readOrgPath(host) || null} dashboard={readDashboard(host)} />
        </QueryClientProvider>,
      );
    };

    const sync = () => {
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);
      const seen = new Set<HTMLElement>();

      hosts.forEach((host) => {
        seen.add(host);
        const key = hostKey(host);
        if (lastKeyRef.current.get(host) === key && rootsRef.current.has(host)) {
          return;
        }
        lastKeyRef.current.set(host, key);
        renderHost(host);
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          rootsRef.current.delete(host);
          lastKeyRef.current.delete(host);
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

    const observer = new MutationObserver(scheduleSync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-org-path', 'data-manager-name'],
    });

    return () => {
      if (resyncTimer) clearTimeout(resyncTimer);
      window.removeEventListener('hashchange', scheduleSync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, scheduleSync);
      observer.disconnect();
      unmountAllEmbedRoots(rootsRef.current);
      lastKeyRef.current.clear();
    };
  }, []);

  return null;
}
