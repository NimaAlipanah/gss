import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHqStaffAssignmentDistributionsSection,
  fetchHqStaffAssignmentProvincesSection,
  fetchHqStaffAssignmentSummarySection,
  fetchHqStaffAssignmentTimeSeriesSection,
  type HqProcessDistributionRow,
  type HqProcessRichAnalyticsBase,
  type HqProcessRichReportWindow,
  type HqProcessTerritoryRow,
  type HqProcessTimeBucketRow,
  type HqStaffAssignmentReportFilterParams,
} from '../../api/hqProcessAnalytics';
import type { HqInternshipProvinceMapMetricRow } from '../../api/hqAnalytics';

export type StaffAssignmentSectionState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

function emptySection<T>(): StaffAssignmentSectionState<T> {
  return { loading: false, error: null, data: null };
}

type SummarySec = Record<string, unknown>;
type DistSec = { distributions?: HqProcessDistributionRow[] };
type ProvSec = {
  byProvince?: HqProcessTerritoryRow[];
  byRegion?: HqProcessTerritoryRow[];
  bySchool?: HqProcessTerritoryRow[];
  provinceMap?: HqInternshipProvinceMapMetricRow[];
};
type TimeSec = {
  timeBuckets?: HqProcessTimeBucketRow[];
  timeSeries?: Array<{ date: string; count: number }>;
};

const FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'regionKartabl', titleFa: 'کارتابل منطقه' },
  { id: 'hourCapUtilization', titleFa: 'بهره‌برداری از سقف ساعت' },
  { id: 'supervisorBlockers', titleFa: 'موانع مربی / آمادگی کلاس' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
];

export function mergeStaffAssignmentSections(input: {
  summary: SummarySec | null;
  distributions: DistSec | null;
  provinces: ProvSec | null;
  timeSeries: TimeSec | null;
}): (HqProcessRichAnalyticsBase & Record<string, unknown>) | null {
  if (!input.summary) return null;
  return {
    flowKey: String(input.summary.flowKey ?? 'staff-assignment'),
    flowTitleFa: String(input.summary.flowTitleFa ?? 'تخصیص نیروی اداری'),
    generatedAt: String(input.summary.generatedAt ?? new Date().toISOString()),
    window: (input.summary.window ?? {}) as HqProcessRichReportWindow,
    filters: input.summary.filters,
    totals: input.summary.totals,
    summary: input.summary.summary ?? input.summary.totals,
    personnelComposition: input.summary.personnelComposition,
    statusFunnel: input.summary.statusFunnel,
    regionKartabl: input.summary.regionKartabl,
    hourCapUtilization: input.summary.hourCapUtilization,
    supervisorBlockers: input.summary.supervisorBlockers,
    hrm: input.summary.hrm,
    meta: input.summary.meta,
    distributions: input.distributions?.distributions ?? [],
    byProvince: input.provinces?.byProvince ?? [],
    byRegion: input.provinces?.byRegion ?? [],
    bySchool: input.provinces?.bySchool ?? [],
    provinceMap: input.provinces?.provinceMap ?? [],
    timeBuckets: input.timeSeries?.timeBuckets ?? [],
    timeSeries: input.timeSeries?.timeSeries ?? [],
    sections: FLOW_SECTIONS,
    samples: [],
  };
}

export function useHqStaffAssignmentAnalyticsSections(
  filterParams: HqStaffAssignmentReportFilterParams,
  bucket: string,
  enabled = true,
) {
  const [summary, setSummary] = useState<StaffAssignmentSectionState<SummarySec>>(emptySection);
  const [distributions, setDistributions] = useState<StaffAssignmentSectionState<DistSec>>(emptySection);
  const [provinces, setProvinces] = useState<StaffAssignmentSectionState<ProvSec>>(emptySection);
  const [timeSeries, setTimeSeries] = useState<StaffAssignmentSectionState<TimeSec>>(emptySection);

  const gens = useRef({
    summary: 0,
    distributions: 0,
    provinces: 0,
    timeSeries: 0,
  });

  const filterKey = useMemo(() => JSON.stringify({ ...filterParams, bucket }), [filterParams, bucket]);
  const params = useMemo(
    () => ({ ...filterParams, bucket: bucket as HqStaffAssignmentReportFilterParams['bucket'] }),
    [filterParams, bucket],
  );

  const reloadAll = useCallback(() => {
    if (!enabled) return;
    const g = gens.current;
    g.summary += 1;
    g.distributions += 1;
    g.provinces += 1;
    g.timeSeries += 1;
    const sId = g.summary;
    const dId = g.distributions;
    const pId = g.provinces;
    const tId = g.timeSeries;

    setSummary({ loading: true, error: null, data: null });
    setDistributions({ loading: true, error: null, data: null });
    setProvinces({ loading: true, error: null, data: null });
    setTimeSeries({ loading: true, error: null, data: null });

    void fetchHqStaffAssignmentSummarySection(params)
      .then((data) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: e instanceof Error ? e.message : 'خطا در خلاصه', data: null });
      });

    void fetchHqStaffAssignmentDistributionsSection(params)
      .then((data) => {
        if (gens.current.distributions !== dId) return;
        setDistributions({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.distributions !== dId) return;
        setDistributions({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در توزیع‌ها',
          data: null,
        });
      });

    void fetchHqStaffAssignmentProvincesSection(params)
      .then((data) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: e instanceof Error ? e.message : 'خطا در استان‌ها', data: null });
      });

    void fetchHqStaffAssignmentTimeSeriesSection(params)
      .then((data) => {
        if (gens.current.timeSeries !== tId) return;
        setTimeSeries({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.timeSeries !== tId) return;
        setTimeSeries({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در روند زمانی',
          data: null,
        });
      });
  }, [params, enabled]);

  useEffect(() => {
    if (!enabled) return;
    reloadAll();
  }, [reloadAll, filterKey, enabled]);

  const anyLoading =
    summary.loading || distributions.loading || provinces.loading || timeSeries.loading;

  const coreError =
    summary.error;

  const merged = useMemo(
    () =>
      mergeStaffAssignmentSections({
        summary: summary.data,
        distributions: distributions.data,
        provinces: provinces.data,
        timeSeries: timeSeries.data,
      }),
    [summary.data, distributions.data, provinces.data, timeSeries.data],
  );

  return {
    summary,
    distributions,
    provinces,
    timeSeries,
    anyLoading,
    coreError,
    merged,
    reloadAll,
  };
}
