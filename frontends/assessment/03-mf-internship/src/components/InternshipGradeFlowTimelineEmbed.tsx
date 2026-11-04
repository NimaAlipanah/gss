import { useCallback, useEffect, useState } from 'react';
import { fetchClassGradeTimeline, type ClassGradeTimelineData } from '../api/internship';
import { fetchPublishedFlowSpecMeta } from '../api/flowRuntime';
import { InternshipGradeFlowTimelinePanel } from './InternshipGradeFlowTimelinePanel';
import { timelineApiToGradeDetail, type GradeWorkflowDetail } from '../utils/internshipGradeWorkflowTimelineModel';

const GRADE_FLOW_KEY = 'internship.grade.submission.v1';
const GRADE_FLOW_NAME_FALLBACK = 'ثبت نمره شایستگی کارورزی';

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '').trim(),
  );
}

export function InternshipGradeFlowTimelineEmbed({
  operationalClassId,
  refreshOnMount = true,
  variant = 'timelineOnly',
  embedded = false,
}: {
  operationalClassId: string;
  refreshOnMount?: boolean;
  variant?: 'full' | 'timelineOnly';
  embedded?: boolean;
}) {
  const [detail, setDetail] = useState<GradeWorkflowDetail | null>(null);
  const [flowDefName, setFlowDefName] = useState('');
  const [loading, setLoading] = useState(Boolean(refreshOnMount));
  const [flowSpecLoading, setFlowSpecLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadTimeline = useCallback(async (classId: string, cancelled: () => boolean) => {
    setLoading(true);
    setFlowSpecLoading(true);
    setError(null);
    try {
      const data: ClassGradeTimelineData = await fetchClassGradeTimeline(classId);
      if (cancelled()) return;
      setDetail(timelineApiToGradeDetail(data));
      try {
        const meta = await fetchPublishedFlowSpecMeta(data.flowKey || GRADE_FLOW_KEY);
        if (!cancelled()) setFlowDefName(meta.name || GRADE_FLOW_NAME_FALLBACK);
      } catch {
        if (!cancelled()) setFlowDefName(GRADE_FLOW_NAME_FALLBACK);
      } finally {
        if (!cancelled()) setFlowSpecLoading(false);
      }
    } catch (e) {
      if (!cancelled()) {
        setError(e instanceof Error ? e.message : 'خطا در بارگذاری گردش کار');
        setFlowSpecLoading(false);
      }
    } finally {
      if (!cancelled()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = String(operationalClassId || '').trim();
    if (!id || !isUuid(id)) {
      setDetail(null);
      setFlowDefName('');
      setLoading(false);
      setFlowSpecLoading(false);
      setError('شناسه کلاس یافت نشد');
      return;
    }

    let cancelled = false;
    void loadTimeline(id, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [operationalClassId, refreshOnMount, refreshTick, loadTimeline]);

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<{ operationalClassId?: string }>;
      const targetId = String(custom.detail?.operationalClassId || '').trim();
      const currentId = String(operationalClassId || '').trim();
      if (!targetId || !currentId || targetId !== currentId) return;
      setRefreshTick((n) => n + 1);
    };
    window.addEventListener('internship:grade-timeline-resync', handler);
    return () => window.removeEventListener('internship:grade-timeline-resync', handler);
  }, [operationalClassId]);

  return (
    <InternshipGradeFlowTimelinePanel
      detail={detail}
      flowDefName={flowDefName}
      loading={loading}
      flowSpecLoading={flowSpecLoading}
      error={error}
      variant={variant}
      embedded={embedded}
    />
  );
}
