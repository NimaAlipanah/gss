import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHqGradeCertificateDistributionsSection,
  fetchHqGradeCertificateProvincesSection,
  fetchHqGradeCertificateSummarySection,
  fetchHqGradeCertificateTimeSeriesSection,
  type HqGradeCertificateReportFilterParams,
  type HqProcessDistributionRow,
  type HqProcessRichAnalyticsBase,
  type HqProcessRichReportWindow,
  type HqProcessTerritoryRow,
  type HqProcessTimeBucketRow,
} from '../../api/hqProcessAnalytics';
import type { HqInternshipProvinceMapMetricRow } from '../../api/hqAnalytics';

export type GradeCertificateSectionState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

function emptySection<T>(): GradeCertificateSectionState<T> {
  return { loading: false, error: null, data: null };
}

type SummarySec = Record<string, unknown>;
type DistSec = { distributions?: HqProcessDistributionRow[]; locationScopeBreakdown?: Record<string, number> };
type ProvSec = {
  byProvince?: HqProcessTerritoryRow[];
  byRegion?: HqProcessTerritoryRow[];
  bySchool?: HqProcessTerritoryRow[];
  provinceMap?: HqInternshipProvinceMapMetricRow[];
  geoBreakdown?: { byProvince?: Array<{ name: string; count: number }>; byRegion?: Array<{ name: string; count: number }> };
};
type TimeSec = {
  timeBuckets?: HqProcessTimeBucketRow[];
  timeSeries?: Array<{ date: string; count: number }>;
};

const FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'contracts', titleFa: 'کلاس و دانش‌آموز' },
  { id: 'sidaExport', titleFa: 'ارسال به سیدا' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'managerKartabl', titleFa: 'کارتابل مدیر' },
  { id: 'certificateCoverage', titleFa: 'پوشش گواهی' },
  { id: 'passFail', titleFa: 'قبولی / مردودی' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
];

export function mergeGradeCertificateSections(input: {
  summary: SummarySec | null;
  distributions: DistSec | null;
  provinces: ProvSec | null;
  timeSeries: TimeSec | null;
}): (HqProcessRichAnalyticsBase & Record<string, unknown>) | null {
  if (!input.summary) return null;
  return {
    flowKey: String(input.summary.flowKey ?? 'grade-certificate'),
    flowTitleFa: String(input.summary.flowTitleFa ?? 'ثبت نمره و گواهینامه'),
    generatedAt: String(input.summary.generatedAt ?? new Date().toISOString()),
    window: (input.summary.window ?? {}) as HqProcessRichReportWindow,
    filters: input.summary.filters,
    overview: input.summary.overview ?? input.summary.summary,
    summary: input.summary.summary ?? input.summary.overview,
    contracts: input.summary.contracts,
    sidaExportByBase: input.summary.sidaExportByBase,
    statusFunnel: input.summary.statusFunnel,
    statusDistribution: input.summary.statusDistribution,
    managerKartabl: input.summary.managerKartabl,
    certificateCoverage: input.summary.certificateCoverage,
    passFailBreakdown: input.summary.passFailBreakdown,
    meta: input.summary.meta,
    locationScopeBreakdown: input.distributions?.locationScopeBreakdown ?? {},
    distributions: input.distributions?.distributions ?? [],
    byProvince: input.provinces?.byProvince ?? [],
    byRegion: input.provinces?.byRegion ?? [],
    bySchool: input.provinces?.bySchool ?? [],
    provinceMap: input.provinces?.provinceMap ?? [],
    geoBreakdown: input.provinces?.geoBreakdown,
    timeBuckets: input.timeSeries?.timeBuckets ?? [],
    timeSeries: input.timeSeries?.timeSeries ?? [],
    sections: FLOW_SECTIONS,
    samples: [],
  };
}

export function useHqGradeCertificateAnalyticsSections(
  filterParams: HqGradeCertificateReportFilterParams,
  bucket: string,
  enabled = true,
) {
  const [summary, setSummary] = useState<GradeCertificateSectionState<SummarySec>>(emptySection);
  const [distributions, setDistributions] = useState<GradeCertificateSectionState<DistSec>>(emptySection);
  const [provinces, setProvinces] = useState<GradeCertificateSectionState<ProvSec>>(emptySection);
  const [timeSeries, setTimeSeries] = useState<GradeCertificateSectionState<TimeSec>>(emptySection);

  const gens = useRef({
    summary: 0,
    distributions: 0,
    provinces: 0,
    timeSeries: 0,
  });

  const filterKey = useMemo(() => JSON.stringify({ ...filterParams, bucket }), [filterParams, bucket]);
  const params = useMemo(
    () => ({ ...filterParams, bucket: bucket as HqGradeCertificateReportFilterParams['bucket'] }),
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

    void fetchHqGradeCertificateSummarySection(params)
      .then((data) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: e instanceof Error ? e.message : 'خطا در خلاصه', data: null });
      });

    void fetchHqGradeCertificateDistributionsSection(params)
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

    void fetchHqGradeCertificateProvincesSection(params)
      .then((data) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: e instanceof Error ? e.message : 'خطا در استان‌ها', data: null });
      });

    void fetchHqGradeCertificateTimeSeriesSection(params)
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

  const coreError = summary.error;

  const merged = useMemo(
    () =>
      mergeGradeCertificateSections({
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
