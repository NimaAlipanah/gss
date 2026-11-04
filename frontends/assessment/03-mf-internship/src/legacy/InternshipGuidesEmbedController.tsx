/**
 * راهنماهای HQ را در اسلات‌های legacy نمایش می‌دهد.
 */
import { useEffect, useRef, useState } from 'react';
import type { Root } from 'react-dom/client';
import { fetchRuntimeInternshipGuides } from '../api/guides';
import type { InternshipGuideItem } from '../api/hqRuntime';
import { InternshipGuideAlerts } from '../components/InternshipGuideAlerts';
import { getLegacyRouteFromHash } from '../utils/legacyHashRoute';
import { guidesForLegacyPage } from '../utils/internshipGuidesRuntime';
import { getOrCreateEmbedRoot, releaseEmbedRoot, unmountAllEmbedRoots } from './embedRootUtils';

const ROOT_CLASS = 'internship-guides-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';

function legacyRoleKey(): string {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { role?: string } } } };
  };
  return String(w.__INTERNSHIP__?.Store?.get?.()?.currentUser?.role || '');
}

export function InternshipGuidesEmbedController() {
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const guidesRef = useRef<InternshipGuideItem[]>([]);
  const [guides, setGuides] = useState<InternshipGuideItem[]>([]);

  guidesRef.current = guides;

  useEffect(() => {
    let cancelled = false;
    void fetchRuntimeInternshipGuides()
      .then((doc) => {
        if (!cancelled) setGuides(doc.guides || []);
      })
      .catch(() => {
        if (!cancelled) setGuides([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let resyncTimer: ReturnType<typeof setTimeout> | null = null;

    const sync = () => {
      const route = getLegacyRouteFromHash();
      const role = legacyRoleKey();
      const visible = guidesForLegacyPage(guidesRef.current, route, role);
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);

      const seen = new Set<HTMLElement>();
      hosts.forEach((host) => {
        seen.add(host);
        const root = getOrCreateEmbedRoot(host);
        rootsRef.current.set(host, root);
        root.render(<InternshipGuideAlerts guides={visible} />);
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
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

    return () => {
      if (resyncTimer) clearTimeout(resyncTimer);
      window.removeEventListener('hashchange', scheduleSync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, scheduleSync);
      unmountAllEmbedRoots(rootsRef.current);
    };
  }, []);

  useEffect(() => {
    const route = getLegacyRouteFromHash();
    const role = legacyRoleKey();
    const visible = guidesForLegacyPage(guides, route, role);
    rootsRef.current.forEach((root) => {
      root.render(<InternshipGuideAlerts guides={visible} />);
    });
  }, [guides]);

  return null;
}
