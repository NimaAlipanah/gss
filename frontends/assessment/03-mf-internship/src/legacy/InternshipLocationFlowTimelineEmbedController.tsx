/**
 * تایم‌لاین غنی گردش کار ثبت محل را در اسلات‌های legacy mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { isLocationRegistrationUuid } from '../api/internship';
import { InternshipLocationFlowTimelineEmbed } from '../components/InternshipLocationFlowTimelineEmbed';
import { parseLocationWorkflowFromDataset } from '../utils/locationWorkflowPresentation';
import {
  getOrCreateEmbedRoot,
  releaseEmbedRoot,
  releaseEmbedRootImmediate,
  unmountAllEmbedRoots,
} from './embedRootUtils';

const ROOT_CLASS = 'internship-location-flow-timeline-embed';
const RELEASE_EMBEDS_KEY = '__INTERNSHIP_RELEASE_LOCATION_TIMELINE_EMBEDS__';

type LocationTimelineReleaseApi = {
  [RELEASE_EMBEDS_KEY]?: () => void;
};

type HostMountSnapshot = { registrationId: string; workflowJson: string };

function readRegistrationId(host: HTMLElement): string {
  return String(
    host.dataset.locationRegistrationId || host.getAttribute('data-location-registration-id') || '',
  ).trim();
}

function readWorkflowJson(host: HTMLElement): string {
  return String(
    host.dataset.locationWorkflow || host.getAttribute('data-location-workflow') || '',
  ).trim();
}

function hostMountSnapshot(host: HTMLElement): HostMountSnapshot {
  return { registrationId: readRegistrationId(host), workflowJson: readWorkflowJson(host) };
}

function snapshotsEqual(a: HostMountSnapshot, b: HostMountSnapshot): boolean {
  return a.registrationId === b.registrationId && a.workflowJson === b.workflowJson;
}

export function InternshipLocationFlowTimelineEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  /** جلوگیری از root.render تکراری — هر render داخل embed، MutationObserver را دوباره fire می‌کند */
  const lastMountRef = useRef(new WeakMap<HTMLElement, HostMountSnapshot>());

  const renderHost = (host: HTMLElement, snapshot: HostMountSnapshot) => {
    const prev = lastMountRef.current.get(host);
    if (prev && snapshotsEqual(prev, snapshot)) {
      return;
    }
    lastMountRef.current.set(host, snapshot);

    const root = getOrCreateEmbedRoot(host);
    rootsRef.current.set(host, root);
    const { registrationId } = snapshot;
    if (!registrationId || !isLocationRegistrationUuid(registrationId)) {
      root.render(null);
      return;
    }
    const currentAuth = authRef.current;
    if (!currentAuth) {
      root.render(null);
      return;
    }
    const initialWorkflow = parseLocationWorkflowFromDataset(snapshot.workflowJson);
    root.render(
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthContext.Provider value={currentAuth}>
          <InternshipLocationFlowTimelineEmbed
            registrationId={registrationId}
            initialWorkflow={initialWorkflow}
            initialWorkflowJson={snapshot.workflowJson}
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
        lastMountRef.current.delete(host);
        rootsRef.current.delete(host);
        releaseEmbedRootImmediate(host, root);
      });
    };

    const sync = () => {
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);
      const seen = new Set<HTMLElement>();

      hosts.forEach((host) => {
        seen.add(host);
        renderHost(host, hostMountSnapshot(host));
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          lastMountRef.current.delete(host);
          rootsRef.current.delete(host);
          releaseEmbedRoot(host, root);
        }
      });
    };

    const w = window as unknown as LocationTimelineReleaseApi;
    w[RELEASE_EMBEDS_KEY] = () => {
      releaseTrackedHosts(Array.from(document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`)));
    };

    sync();
    const observer = new MutationObserver(() => {
      queueMicrotask(sync);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-location-registration-id', 'data-location-workflow'],
    });

    return () => {
      observer.disconnect();
      delete w[RELEASE_EMBEDS_KEY];
      unmountAllEmbedRoots(rootsRef.current);
      rootsRef.current.clear();
    };
  }, [auth]);

  return null;
}
