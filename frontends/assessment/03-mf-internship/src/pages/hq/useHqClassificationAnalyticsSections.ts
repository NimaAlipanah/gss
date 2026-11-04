import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHqClassificationDetailsSection,
  fetchHqClassificationDistributionsSection,
  fetchHqClassificationProvincesSection,
  fetchHqClassificationSummarySection,
  fetchHqClassificationTimeSeriesSection,
  type HqClassificationReportFilterParams,
  type HqProcessDistributionRow,
  type HqProcessRichAnalyticsBase,
  type HqProcessRichReportWindow,
  type HqProcessTerritoryRow,
  type HqProcessTimeBucketRow,
} from '../../api/hqProcessAnalytics';
import type { HqInternshipProvinceMapMetricRow } from '../../api/hqAnalytics';

export const CLASSIFICATION_DETAIL_LIMIT_OPTIONS = [10, 20, 50, 0] as const;
export const CLASSIFICATION_DETAIL_DEFAULT_LIMIT = 20;

export type ClassificationSectionState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

function emptySection<T>(): ClassificationSectionState<T> {
  return { loading: false, error: null, data: null };
}

type SummarySec = Record<string, unknown>;
type DistSec = {
  distributions?: HqProcessDistributionRow[];
  locationScopeBreakdown?: Record<string, number>;
};
type ProvSec = {
  byProvince?: HqProcessTerritoryRow[];
  byRegion?: HqProcessTerritoryRow[];
  bySchool?: HqProcessTerritoryRow[];
  provinceMap?: HqInternshipProvinceMapMetricRow[];
  geoBreakdown?: Record<string, unknown>;
};
type TimeSec = {
  timeBuckets?: HqProcessTimeBucketRow[];
  timeSeries?: Array<{ date: string; count: number }>;
};
type DetailsSec = {
  kind: string;
  limit: number;
  totalCount: number;
  distributions: HqProcessDistributionRow[];
};

const FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'statusDistribution', titleFa: 'توزیع وضعیت' },
  { id: 'locationScope', titleFa: 'محل اجرا' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
  { id: 'f07Readiness', titleFa: 'آمادگی مربی (F07)' },
];

export function mergeClassificationSections(input: {
  summary: SummarySec | null;
  distributions: DistSec | null;
  provinces: ProvSec | null;
  timeSeries: TimeSec | null;
  majors: DetailsSec | null;
}): (HqProcessRichAnalyticsBase & Record<string, unknown>) | null {
  if (!input.summary) return null;
  const distRows = [
    ...((input.distributions?.distributions ?? []).filter((d) => d.dimension !== 'major')),
    ...(input.majors?.distributions ?? []),
  ];
  return {
    flowKey: String(input.summary.flowKey ?? 'classification'),
    flowTitleFa: String(input.summary.flowTitleFa ?? 'کلاس‌بندی'),
    generatedAt: String(input.summary.generatedAt ?? new Date().toISOString()),
    window: (input.summary.window ?? {}) as HqProcessRichReportWindow,
    filters: input.summary.filters,
    overview: input.summary.overview,
    summary: input.summary.summary,
    statusFunnel: input.summary.statusFunnel,
    statusDistribution: input.summary.statusDistribution,
    f07Readiness: input.summary.f07Readiness,
    schoolTypeBreakdown: input.summary.schoolTypeBreakdown,
    meta: input.summary.meta,
    locationScopeBreakdown: input.distributions?.locationScopeBreakdown ?? {},
    distributions: distRows,
    byProvince: input.provinces?.byProvince ?? [],
    byRegion: input.provinces?.byRegion ?? [],
    bySchool: input.provinces?.bySchool ?? [],
    provinceMap: input.provinces?.provinceMap ?? [],
    geoBreakdown: input.provinces?.geoBreakdown,
    timeBuckets: input.timeSeries?.timeBuckets ?? [],
    timeSeries: input.timeSeries?.timeSeries ?? [],
    sections: FLOW_SECTIONS,
    recentClasses: [],
    samples: [],
    majorsTotalCount: input.majors?.totalCount ?? 0,
    majorsLimit: input.majors?.limit ?? 0,
  };
}

export function useHqClassificationAnalyticsSections(
  filterParams: HqClassificationReportFilterParams,
  bucket: string,
  majorsLimit: number,
  enabled = true,
) {
  const [summary, setSummary] = useState<ClassificationSectionState<SummarySec>>(emptySection);
  const [distributions, setDistributions] = useState<ClassificationSectionState<DistSec>>(emptySection);
  const [provinces, setProvinces] = useState<ClassificationSectionState<ProvSec>>(emptySection);
  const [timeSeries, setTimeSeries] = useState<ClassificationSectionState<TimeSec>>(emptySection);
  const [majors, setMajors] = useState<ClassificationSectionState<DetailsSec>>(emptySection);

  const gens = useRef({
    summary: 0,
    distributions: 0,
    provinces: 0,
    timeSeries: 0,
    majors: 0,
  });

  const filterKey = useMemo(() => JSON.stringify({ ...filterParams, bucket }), [filterParams, bucket]);
  const params = useMemo(
    () => ({ ...filterParams, bucket: bucket as HqClassificationReportFilterParams['bucket'] }),
    [filterParams, bucket],
  );

  const reloadCore = useCallback(() => {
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

    void fetchHqClassificationSummarySection(params)
      .then((data) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: e instanceof Error ? e.message : 'خطا در خلاصه', data: null });
      });

    void fetchHqClassificationDistributionsSection(params)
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

    void fetchHqClassificationProvincesSection(params)
      .then((data) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: e instanceof Error ? e.message : 'خطا در استان‌ها', data: null });
      });

    void fetchHqClassificationTimeSeriesSection(params)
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

  const reloadMajors = useCallback(() => {
    if (!enabled) return;
    gens.current.majors += 1;
    const id = gens.current.majors;
    setMajors({ loading: true, error: null, data: null });
    void fetchHqClassificationDetailsSection({
      ...params,
      kind: 'majors',
      limit: majorsLimit,
    })
      .then((data) => {
        if (gens.current.majors !== id) return;
        setMajors({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.majors !== id) return;
        setMajors({ loading: false, error: e instanceof Error ? e.message : 'خطا در رشته‌ها', data: null });
      });
  }, [params, majorsLimit, enabled]);

  useEffect(() => {
    if (!enabled) return;
    reloadCore();
  }, [reloadCore, filterKey, enabled]);

  useEffect(() => {
    if (!enabled) return;
    reloadMajors();
  }, [reloadMajors, enabled]);

  const reloadAll = useCallback(() => {
    reloadCore();
    reloadMajors();
  }, [reloadCore, reloadMajors]);

  const anyLoading =
    summary.loading || distributions.loading || provinces.loading || timeSeries.loading || majors.loading;

  const coreError = summary.error;

  const merged = useMemo(
    () =>
      mergeClassificationSections({
        summary: summary.data,
        distributions: distributions.data,
        provinces: provinces.data,
        timeSeries: timeSeries.data,
        majors: majors.data,
      }),
    [summary.data, distributions.data, provinces.data, timeSeries.data, majors.data],
  );

  return {
    summary,
    distributions,
    provinces,
    timeSeries,
    majors,
    anyLoading,
    coreError,
    merged,
    reloadAll,
  };
}
