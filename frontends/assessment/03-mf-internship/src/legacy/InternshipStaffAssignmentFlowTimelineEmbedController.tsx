/**
 * تایم‌لاین دو مرحله‌ای تخصیص نیروی اداری را در اسلات‌های legacy mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { InternshipStaffAssignmentFlowTimelineEmbed } from '../components/InternshipStaffAssignmentFlowTimelineEmbed';
import {
  getOrCreateEmbedRoot,
  releaseEmbedRoot,
  releaseEmbedRootImmediate,
  unmountAllEmbedRoots,
} from './embedRootUtils';

const ROOT_CLASS = 'internship-staff-assignment-flow-timeline-embed';
const RELEASE_EMBEDS_KEY = '__INTERNSHIP_RELEASE_STAFF_ASSIGNMENT_TIMELINE_EMBEDS__';

type StaffTimelineReleaseApi = {
  [RELEASE_EMBEDS_KEY]?: () => void;
};

function readProfileId(host: HTMLElement): string {
  return String(
    host.dataset.staffAssignmentProfileId ||
      host.getAttribute('data-staff-assignment-profile-id') ||
      '',
  ).trim();
}

export function InternshipStaffAssignmentFlowTimelineEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const lastProfileRef = useRef(new WeakMap<HTMLElement, string>());

  const renderHost = (host: HTMLElement, profileId: string) => {
    const prev = lastProfileRef.current.get(host);
    if (prev === profileId) return;
    lastProfileRef.current.set(host, profileId);

    const root = getOrCreateEmbedRoot(host);
    rootsRef.current.set(host, root);
    const currentAuth = authRef.current;
    if (!profileId || !currentAuth) {
      root.render(null);
      return;
    }
    root.render(
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthContext.Provider value={currentAuth}>
          <InternshipStaffAssignmentFlowTimelineEmbed
            profileId={profileId}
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
        lastProfileRef.current.delete(host);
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
        renderHost(host, readProfileId(host));
      });
    };

    (window as unknown as StaffTimelineReleaseApi)[RELEASE_EMBEDS_KEY] = () => {
      releaseTrackedHosts(Array.from(rootsRef.current.keys()));
      unmountAllEmbedRoots();
    };

    scan();
    const observer = new MutationObserver(() => scan());
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    return () => {
      observer.disconnect();
      delete (window as unknown as StaffTimelineReleaseApi)[RELEASE_EMBEDS_KEY];
      rootsRef.current.forEach((root, host) => releaseEmbedRoot(host, root));
      rootsRef.current.clear();
    };
  }, [auth]);

  return null;
}
