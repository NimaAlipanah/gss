import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHqInternshipAnalyticsDetails,
  fetchHqInternshipAnalyticsDistributions,
  fetchHqInternshipAnalyticsProvinces,
  fetchHqInternshipAnalyticsSectionTimeSeries,
  fetchHqInternshipAnalyticsSummary,
  type HqInternshipAnalyticsDetailsSection,
  type HqInternshipAnalyticsDistributionsSection,
  type HqInternshipAnalyticsFilterParams,
  type HqInternshipAnalyticsProvincesSection,
  type HqInternshipAnalyticsReportData,
  type HqInternshipAnalyticsSummarySection,
  type HqInternshipAnalyticsTimeSeriesSection,
} from '../../api/hqAnalytics';

export const PERMIT_DETAIL_LIMIT_OPTIONS = [10, 20, 50, 0] as const;
export const PERMIT_DETAIL_DEFAULT_LIMIT = 20;

export type PermitSectionState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

function emptySection<T>(): PermitSectionState<T> {
  return { loading: false, error: null, data: null };
}

export function useHqInternshipAnalyticsSections(
  filterParams: HqInternshipAnalyticsFilterParams,
  bucket: string,
  majorsLimit: number,
  branchesLimit: number,
) {
  const [summary, setSummary] = useState<PermitSectionState<HqInternshipAnalyticsSummarySection>>(emptySection);
  const [distributions, setDistributions] =
    useState<PermitSectionState<HqInternshipAnalyticsDistributionsSection>>(emptySection);
  const [provinces, setProvinces] =
    useState<PermitSectionState<HqInternshipAnalyticsProvincesSection>>(emptySection);
  const [timeSeries, setTimeSeries] =
    useState<PermitSectionState<HqInternshipAnalyticsTimeSeriesSection>>(emptySection);
  const [majors, setMajors] = useState<PermitSectionState<HqInternshipAnalyticsDetailsSection>>(emptySection);
  const [branches, setBranches] = useState<PermitSectionState<HqInternshipAnalyticsDetailsSection>>(emptySection);

  const gens = useRef({
    summary: 0,
    distributions: 0,
    provinces: 0,
    timeSeries: 0,
    majors: 0,
    branches: 0,
  });

  const filterKey = useMemo(() => JSON.stringify({ ...filterParams, bucket }), [filterParams, bucket]);
  const params = useMemo(
    () => ({ ...filterParams, bucket: bucket as HqInternshipAnalyticsFilterParams['bucket'] }),
    [filterParams, bucket],
  );

  const reloadCore = useCallback(() => {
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

    void fetchHqInternshipAnalyticsSummary(params)
      .then((data) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: e instanceof Error ? e.message : 'خطا در خلاصه', data: null });
      });

    void fetchHqInternshipAnalyticsDistributions(params)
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

    void fetchHqInternshipAnalyticsProvinces(params)
      .then((data) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: e instanceof Error ? e.message : 'خطا در استان‌ها', data: null });
      });

    void fetchHqInternshipAnalyticsSectionTimeSeries(params)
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
  }, [params]);

  const reloadMajors = useCallback(() => {
    gens.current.majors += 1;
    const id = gens.current.majors;
    setMajors({ loading: true, error: null, data: null });
    void fetchHqInternshipAnalyticsDetails({
      ...params,
      kind: 'majors',
      limit: majorsLimit === 0 ? null : majorsLimit,
      all: majorsLimit === 0,
    })
      .then((data) => {
        if (gens.current.majors !== id) return;
        setMajors({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.majors !== id) return;
        setMajors({ loading: false, error: e instanceof Error ? e.message : 'خطا در رشته‌ها', data: null });
      });
  }, [params, majorsLimit]);

  const reloadBranches = useCallback(() => {
    gens.current.branches += 1;
    const id = gens.current.branches;
    setBranches({ loading: true, error: null, data: null });
    void fetchHqInternshipAnalyticsDetails({
      ...params,
      kind: 'branches',
      limit: branchesLimit === 0 ? null : branchesLimit,
      all: branchesLimit === 0,
    })
      .then((data) => {
        if (gens.current.branches !== id) return;
        setBranches({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.branches !== id) return;
        setBranches({ loading: false, error: e instanceof Error ? e.message : 'خطا در شاخه‌ها', data: null });
      });
  }, [params, branchesLimit]);

  useEffect(() => {
    reloadCore();
  }, [reloadCore, filterKey]);

  useEffect(() => {
    reloadMajors();
  }, [reloadMajors]);

  useEffect(() => {
    reloadBranches();
  }, [reloadBranches]);

  const reloadAll = useCallback(() => {
    reloadCore();
    reloadMajors();
    reloadBranches();
  }, [reloadCore, reloadMajors, reloadBranches]);

  const anyLoading =
    summary.loading ||
    distributions.loading ||
    provinces.loading ||
    timeSeries.loading ||
    majors.loading ||
    branches.loading;

  const mergedForExport = useMemo((): HqInternshipAnalyticsReportData | null => {
    if (!summary.data || !provinces.data) return null;
    return {
      generatedAt: summary.data.generatedAt,
      window: summary.data.window,
      totalsAllInWindow: summary.data.totalsAllInWindow,
      summary: summary.data.summary,
      byProvince: provinces.data.byProvince,
      byRegion: [],
      bySchool: [],
      byMajor: majors.data?.byMajor ?? [],
      byBranch: branches.data?.byBranch ?? [],
      byAcademicYear: distributions.data?.byAcademicYear ?? [],
      timeBuckets: timeSeries.data?.timeBuckets ?? [],
      meta: summary.data.meta,
    };
  }, [summary.data, provinces.data, distributions.data, majors.data, branches.data, timeSeries.data]);

  return {
    summary,
    distributions,
    provinces,
    timeSeries,
    majors,
    branches,
    anyLoading,
    mergedForExport,
    reloadAll,
  };
}
