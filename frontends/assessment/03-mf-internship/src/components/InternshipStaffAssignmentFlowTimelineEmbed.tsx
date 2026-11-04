import { useEffect, useState } from 'react';
import {
  fetchCourseStaffAssignmentTimeline,
  type CourseStaffAssignmentTimelineData,
} from '../api/internship';
import { fetchPublishedFlowSpecMeta } from '../api/flowRuntime';
import { InternshipStaffAssignmentFlowTimelinePanel } from './InternshipStaffAssignmentFlowTimelinePanel';
import {
  timelineApiToStaffDetail,
  type StaffAssignmentWorkflowDetail,
} from '../utils/internshipStaffAssignmentMonitoringTimelineModel';

const STAFF_FLOW_KEY = 'internship.staff.assignment.v1';
const STAFF_FLOW_NAME_FALLBACK = 'تخصیص نیروی اداری دوره';

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '').trim(),
  );
}

export function InternshipStaffAssignmentFlowTimelineEmbed({
  profileId,
  refreshOnMount = true,
  variant = 'timelineOnly',
  hideCaseInfo = false,
  embedded = false,
}: {
  profileId: string;
  refreshOnMount?: boolean;
  variant?: 'full' | 'timelineOnly';
  hideCaseInfo?: boolean;
  embedded?: boolean;
}) {
  const [detail, setDetail] = useState<StaffAssignmentWorkflowDetail | null>(null);
  const [flowDefName, setFlowDefName] = useState('');
  const [loading, setLoading] = useState(Boolean(refreshOnMount));
  const [flowSpecLoading, setFlowSpecLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = String(profileId || '').trim();
    if (!id || !isUuid(id)) {
      setDetail(null);
      setFlowDefName('');
      setLoading(false);
      setFlowSpecLoading(false);
      setError('شناسه پروفایل یافت نشد');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFlowSpecLoading(true);
    setError(null);

    void (async () => {
      try {
        const data: CourseStaffAssignmentTimelineData = await fetchCourseStaffAssignmentTimeline(id);
        if (cancelled) return;
        setDetail(timelineApiToStaffDetail(data));
        try {
          const meta = await fetchPublishedFlowSpecMeta(data.flowKey || STAFF_FLOW_KEY);
          if (!cancelled) setFlowDefName(meta.name || STAFF_FLOW_NAME_FALLBACK);
        } catch {
          if (!cancelled) setFlowDefName(STAFF_FLOW_NAME_FALLBACK);
        } finally {
          if (!cancelled) setFlowSpecLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'خطا در بارگذاری گردش کار');
          setFlowSpecLoading(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [profileId, refreshOnMount]);

  return (
    <InternshipStaffAssignmentFlowTimelinePanel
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
