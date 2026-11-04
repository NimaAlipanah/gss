import { useEffect, useRef, useState } from 'react';
import {
  fetchLocationEvents,
  isLocationRegistrationUuid,
  type LocationRegistrationEventsData,
} from '../api/internship';
import {
  fetchPublishedFlowSpecMeta,
  LOCATION_FLOW_SPEC_FALLBACK,
  LOCATION_REGISTRATION_FLOW_KEY,
} from '../api/flowRuntime';
import type { LocationWorkflowDetail } from '../utils/internshipLocationMonitoringApprovalModel';
import { locationWorkflowToDetail } from '../utils/locationWorkflowPresentation';
import { InternshipLocationFlowTimelinePanel } from './InternshipLocationFlowTimelinePanel';

const LOCATION_FLOW_KEY = LOCATION_REGISTRATION_FLOW_KEY;

function isWorkflowAccessError(message: string): boolean {
  const raw = String(message || '');
  return (
    raw.includes('دسترسی به این مسیر') ||
    raw.includes('Forbidden') ||
    raw.includes('دسترسی به گردش کار')
  );
}

export function InternshipLocationFlowTimelineEmbed({
  registrationId,
  initialWorkflow,
  initialWorkflowJson = '',
  refreshOnMount,
  variant = 'timelineOnly',
  hideCaseInfo = false,
  embedded = false,
}: {
  registrationId: string;
  initialWorkflow?: LocationRegistrationEventsData | null;
  /** snapshot پایدار از data-location-workflow — برای جلوگیری از fetch حلقه‌ای */
  initialWorkflowJson?: string;
  refreshOnMount?: boolean;
  variant?: 'full' | 'timelineOnly';
  hideCaseInfo?: boolean;
  embedded?: boolean;
}) {
  const initialDetail = locationWorkflowToDetail(initialWorkflow);
  const shouldRefresh = refreshOnMount ?? !initialDetail;
  const [detail, setDetail] = useState<LocationWorkflowDetail | null>(initialDetail);
  const [flowDefName, setFlowDefName] = useState('');
  const [loading, setLoading] = useState(shouldRefresh && !initialDetail);
  const [flowSpecLoading, setFlowSpecLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef(detail);
  detailRef.current = detail;

  useEffect(() => {
    const id = String(registrationId || '').trim();
    if (!id) {
      setDetail(null);
      setFlowDefName('');
      setLoading(false);
      setFlowSpecLoading(false);
      setError('شناسه درخواست یافت نشد');
      return;
    }

    if (!isLocationRegistrationUuid(id)) {
      setDetail(null);
      setFlowDefName(LOCATION_FLOW_SPEC_FALLBACK.name);
      setLoading(false);
      setFlowSpecLoading(false);
      setError(null);
      return;
    }

    const seededDetail = locationWorkflowToDetail(initialWorkflow);
    if (seededDetail) {
      setDetail(seededDetail);
      setError(null);
    }

    let cancelled = false;

    const loadFlowMeta = async (flowKey: string) => {
      try {
        const meta = await fetchPublishedFlowSpecMeta(flowKey, LOCATION_FLOW_SPEC_FALLBACK);
        if (!cancelled) {
          setFlowDefName(meta.name || LOCATION_FLOW_SPEC_FALLBACK.name);
        }
      } catch {
        if (!cancelled) {
          setFlowDefName(LOCATION_FLOW_SPEC_FALLBACK.name);
        }
      } finally {
        if (!cancelled) setFlowSpecLoading(false);
      }
    };

    const flowKey = initialWorkflow?.flowKey || LOCATION_FLOW_KEY;
    void loadFlowMeta(flowKey);

    if (!shouldRefresh) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const hasVisibleDetail = Boolean(detailRef.current || seededDetail);
    if (!hasVisibleDetail) {
      setLoading(true);
      setDetail(null);
      setError(null);
    } else {
      setLoading(false);
    }

    void (async () => {
      try {
        const data = await fetchLocationEvents(id);
        if (cancelled) return;

        const resolvedFlowKey = data.flowKey || LOCATION_FLOW_KEY;
        if (resolvedFlowKey !== flowKey) {
          setFlowSpecLoading(true);
          await loadFlowMeta(resolvedFlowKey);
        }

        if (!cancelled) {
          setDetail(locationWorkflowToDetail(data));
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          const raw = e instanceof Error ? e.message : 'خطا در بارگذاری گردش کار';
          if (seededDetail && isWorkflowAccessError(raw)) {
            setError(null);
          } else {
            const friendly = isWorkflowAccessError(raw)
              ? 'نمایش گردش کار در حال حاضر در دسترس نیست؛ وضعیت ثبت از بالای صفحه قابل مشاهده است.'
              : raw;
            setError(friendly);
          }
          if (!seededDetail && !detailRef.current) {
            setFlowSpecLoading(false);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [registrationId, initialWorkflowJson, shouldRefresh]);

  return (
    <InternshipLocationFlowTimelinePanel
      detail={detail}
      flowDefName={flowDefName}
      loading={loading}
      flowSpecLoading={flowSpecLoading}
      error={error}
      variant={variant}
      hideCaseInfo={hideCaseInfo}
      embedded={embedded}
    />
  );
}
