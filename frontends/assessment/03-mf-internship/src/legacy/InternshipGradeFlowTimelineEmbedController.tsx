/**
 * تایم‌لاین گردش کار ثبت نمره را در اسلات‌های legacy mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { InternshipGradeFlowTimelineEmbed } from '../components/InternshipGradeFlowTimelineEmbed';
import {
  getOrCreateEmbedRoot,
  releaseEmbedRoot,
  releaseEmbedRootImmediate,
  unmountAllEmbedRoots,
} from './embedRootUtils';

const ROOT_CLASS = 'internship-grade-flow-timeline-embed';
const RELEASE_EMBEDS_KEY = '__INTERNSHIP_RELEASE_GRADE_TIMELINE_EMBEDS__';

type GradeTimelineReleaseApi = {
  [RELEASE_EMBEDS_KEY]?: () => void;
};

function readOperationalClassId(host: HTMLElement): string {
  return String(
    host.dataset.operationalClassId || host.getAttribute('data-operational-class-id') || '',
  ).trim();
}

export function InternshipGradeFlowTimelineEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const lastClassRef = useRef(new WeakMap<HTMLElement, string>());

  const renderHost = (host: HTMLElement, classId: string) => {
    const prev = lastClassRef.current.get(host);
    if (prev === classId) return;
    lastClassRef.current.set(host, classId);

    const root = getOrCreateEmbedRoot(host);
    rootsRef.current.set(host, root);
    const currentAuth = authRef.current;
    if (!classId || !currentAuth) {
      root.render(null);
      return;
    }
    root.render(
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthContext.Provider value={currentAuth}>
          <InternshipGradeFlowTimelineEmbed
            operationalClassId={classId}
            refreshOnMount
            variant="timelineOnly"
            embedded
          />
        </AuthContext.Provider>
      </ThemeProvider>,
    );
  };

  useEffect(() => {
    if (!auth) return undefined;

    const releaseTrackedHosts = (hosts: HTMLElement[]) => {
      hosts.forEach((host) => {
        const root = rootsRef.current.get(host);
        lastClassRef.current.delete(host);
        rootsRef.current.delete(host);
        releaseEmbedRootImmediate(host, root);
      });
    };

    const scan = () => {
      const hosts = Array.from(document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`));
      const alive = new Set(hosts);
      const stale: HTMLElement[] = [];
      rootsRef.current.forEach((_, host) => {
        if (!alive.has(host) || !host.isConnected) stale.push(host);
      });
      releaseTrackedHosts(stale);

      hosts.forEach((host) => {
        renderHost(host, readOperationalClassId(host));
      });
    };

    (window as unknown as GradeTimelineReleaseApi)[RELEASE_EMBEDS_KEY] = () => {
      releaseTrackedHosts(Array.from(rootsRef.current.keys()));
      unmountAllEmbedRoots();
    };

    scan();
    const observer = new MutationObserver(() => scan());
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-operational-class-id'],
    });

    const resyncHandler = () => {
      rootsRef.current.forEach((_, host) => {
        lastClassRef.current.delete(host);
      });
      scan();
    };
    window.addEventListener('internship:grade-timeline-resync', resyncHandler);

    return () => {
      observer.disconnect();
      window.removeEventListener('internship:grade-timeline-resync', resyncHandler);
      delete (window as unknown as GradeTimelineReleaseApi)[RELEASE_EMBEDS_KEY];
      rootsRef.current.forEach((root, host) => releaseEmbedRoot(host, root));
      rootsRef.current.clear();
    };
  }, [auth]);

  return null;
}
