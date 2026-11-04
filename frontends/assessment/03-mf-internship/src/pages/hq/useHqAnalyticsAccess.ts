import { useEffect, useState } from 'react';
import {
  analyticsDepthAllows,
  type HqAnalyticsAccessReport,
  type HqAnalyticsDepth,
  type HqAnalyticsEffectiveAccess,
  type HqAnalyticsReportGrant,
} from '../../api/hqAnalyticsAccess';

export const ANALYTICS_ACCESS_READY_EVENT = 'internship:analytics-access-ready';

export type AnalyticsAccessWindow = HqAnalyticsEffectiveAccess & { ready: boolean };

const CLOSED_GRANT: HqAnalyticsReportGrant = {
  enabled: false,
  closedPresentation: 'hidden',
  maxDepth: 'summary',
};

function readWindow(): AnalyticsAccessWindow | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { __INTERNSHIP_ANALYTICS_ACCESS__?: AnalyticsAccessWindow })
    .__INTERNSHIP_ANALYTICS_ACCESS__;
  if (!api?.ready) return null;
  return api;
}

export function publishAnalyticsAccess(access: HqAnalyticsEffectiveAccess): void {
  const payload: AnalyticsAccessWindow = { ...access, ready: true };
  (window as unknown as { __INTERNSHIP_ANALYTICS_ACCESS__?: AnalyticsAccessWindow }).__INTERNSHIP_ANALYTICS_ACCESS__ =
    payload;
  window.dispatchEvent(new CustomEvent(ANALYTICS_ACCESS_READY_EVENT));
}

export function useHqAnalyticsAccess(): AnalyticsAccessWindow | null {
  const [state, setState] = useState<AnalyticsAccessWindow | null>(() => readWindow());
  useEffect(() => {
    const sync = () => setState(readWindow());
    sync();
    window.addEventListener(ANALYTICS_ACCESS_READY_EVENT, sync);
    return () => window.removeEventListener(ANALYTICS_ACCESS_READY_EVENT, sync);
  }, []);
  return state;
}

export function analyticsGrant(
  access: AnalyticsAccessWindow | null,
  report: HqAnalyticsAccessReport,
): HqAnalyticsReportGrant | null {
  if (!access?.ready) return null;
  if (access.unrestricted) {
    return { enabled: true, closedPresentation: 'hidden', maxDepth: 'school' };
  }
  return access.reports?.[report] ?? CLOSED_GRANT;
}

export function useAnalyticsReportGrant(report: HqAnalyticsAccessReport): {
  loading: boolean;
  enabled: boolean;
  maxDepth: HqAnalyticsDepth;
  actor: AnalyticsAccessWindow['actor'] | 'denied';
  allowsRegion: boolean;
  allowsSchool: boolean;
} {
  const access = useHqAnalyticsAccess();
  const grant = analyticsGrant(access, report);
  if (!grant || !access) {
    return {
      loading: true,
      enabled: false,
      maxDepth: 'summary',
      actor: 'denied',
      allowsRegion: false,
      allowsSchool: false,
    };
  }
  const allowsSchool = analyticsDepthAllows(grant.maxDepth, 'school');
  return {
    loading: false,
    enabled: grant.enabled,
    maxDepth: grant.maxDepth,
    actor: access.actor,
    allowsRegion: analyticsDepthAllows(grant.maxDepth, 'region') && access.actor !== 'region',
    allowsSchool,
  };
}
