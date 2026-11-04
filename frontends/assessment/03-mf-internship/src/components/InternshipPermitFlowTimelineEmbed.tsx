import { useEffect, useState } from 'react';
import {
  fetchInternshipMonitoringCaseDetail,
  fetchInternshipMonitoringFlowTimeline,
  type InternshipMonitoringCaseDetail,
  type InternshipMonitoringFlowTimelineData,
} from '../api/monitoring';
import { FLOW_KEY } from '../api/config';
import { fetchPublishedFlowSpecMeta } from '../api/flowRuntime';
import { InternshipFlowTimelinePanel } from './InternshipFlowTimelinePanel';

export function InternshipPermitFlowTimelineEmbed({ instanceId }: { instanceId: string }) {
  const [data, setData] = useState<InternshipMonitoringFlowTimelineData | null>(null);
  const [caseDetail, setCaseDetail] = useState<InternshipMonitoringCaseDetail | null>(null);
  const [flowDefName, setFlowDefName] = useState('');
  const [flowLabels, setFlowLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [flowSpecLoading, setFlowSpecLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = String(instanceId || '').trim();
    if (!id) {
      setData(null);
      setCaseDetail(null);
      setFlowDefName('');
      setFlowLabels({});
      setLoading(false);
      setFlowSpecLoading(false);
      setError('شناسه گردش کار یافت نشد');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFlowSpecLoading(true);
    setError(null);
    setData(null);
    setCaseDetail(null);

    void (async () => {
      try {
        const [tl, detail] = await Promise.all([
          fetchInternshipMonitoringFlowTimeline(id),
          fetchInternshipMonitoringCaseDetail(id),
        ]);
        if (cancelled) return;
        setData(tl);
        setCaseDetail(detail);

        try {
          const flowKey = tl.flowKey || FLOW_KEY;
          const meta = await fetchPublishedFlowSpecMeta(flowKey);
          if (!cancelled) {
            setFlowDefName(meta.name);
            setFlowLabels(meta.labels);
          }
        } catch {
          if (!cancelled) {
            setFlowDefName('');
            setFlowLabels({});
          }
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
  }, [instanceId]);

  return (
    <InternshipFlowTimelinePanel
      instanceId={instanceId}
      data={data}
      caseDetail={caseDetail}
      flowDefName={flowDefName}
      flowLabels={flowLabels}
      loading={loading}
      flowSpecLoading={flowSpecLoading}
      error={error}
      variant="full"
      hideCaseInfo
      embedded
    />
  );
}
