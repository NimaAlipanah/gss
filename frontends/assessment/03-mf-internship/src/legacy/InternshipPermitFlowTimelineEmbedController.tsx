/**
 * تایم‌لاین غنی گردش کار مجوز را در اسلات‌های legacy (مدال جزئیات) mount می‌کند.
 */
import { useContext, useEffect, useRef } from 'react';
import type { Root } from 'react-dom/client';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { InternshipPermitFlowTimelineEmbed } from '../components/InternshipPermitFlowTimelineEmbed';
import { getOrCreateEmbedRoot, releaseEmbedRoot, unmountAllEmbedRoots } from './embedRootUtils';

const ROOT_CLASS = 'internship-permit-flow-timeline-embed';

function readInstanceId(host: HTMLElement): string {
  return String(host.dataset.flowInstanceId || host.getAttribute('data-flow-instance-id') || '').trim();
}

export function InternshipPermitFlowTimelineEmbedController() {
  const auth = useContext(AuthContext);
  const authRef = useRef(auth);
  authRef.current = auth;
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());

  const renderHost = (host: HTMLElement, instanceId: string) => {
    const root = getOrCreateEmbedRoot(host);
    rootsRef.current.set(host, root);
    if (!instanceId) {
      root.render(null);
      return;
    }
    const currentAuth = authRef.current;
    if (!currentAuth) {
      root.render(null);
      return;
    }
    root.render(
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthContext.Provider value={currentAuth}>
          <InternshipPermitFlowTimelineEmbed instanceId={instanceId} />
        </AuthContext.Provider>
      </ThemeProvider>,
    );
  };

  useEffect(() => {
    if (!auth) return undefined;

    const sync = () => {
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);
      const seen = new Set<HTMLElement>();

      hosts.forEach((host) => {
        seen.add(host);
        renderHost(host, readInstanceId(host));
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          rootsRef.current.delete(host);
          releaseEmbedRoot(host, root);
        }
      });
    };

    sync();
    const observer = new MutationObserver(() => {
      queueMicrotask(sync);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-flow-instance-id'],
    });

    return () => {
      observer.disconnect();
      unmountAllEmbedRoots(rootsRef.current);
    };
  }, [!!auth]);

  useEffect(() => {
    if (!auth) return;
    rootsRef.current.forEach((_root, host) => {
      renderHost(host, readInstanceId(host));
    });
  }, [auth]);

  return null;
}
