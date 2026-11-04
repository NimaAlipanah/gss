import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHqLocationAnalyticsDetails,
  fetchHqLocationAnalyticsDistributions,
  fetchHqLocationAnalyticsProvinces,
  fetchHqLocationAnalyticsSectionTimeSeries,
  fetchHqLocationAnalyticsSummary,
  type HqLocationAnalyticsDetailsSection,
  type HqLocationAnalyticsDistributionsSection,
  type HqLocationAnalyticsFilterParams,
  type HqLocationAnalyticsProvincesSection,
  type HqLocationAnalyticsReportData,
  type HqLocationAnalyticsSummarySection,
  type HqLocationAnalyticsTimeSeriesSection,
} from '../../api/hqAnalytics';

export const LOCATION_DETAIL_LIMIT_OPTIONS = [10, 20, 50, 0] as const; // 0 = همه
export const LOCATION_DETAIL_DEFAULT_LIMIT = 20;

export type LocationSectionState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

function emptySection<T>(): LocationSectionState<T> {
  return { loading: false, error: null, data: null };
}

export function useHqLocationAnalyticsSections(
  filterParams: HqLocationAnalyticsFilterParams,
  bucket: string,
  majorsLimit: number,
  activityLimit: number,
) {
  const [summary, setSummary] = useState<LocationSectionState<HqLocationAnalyticsSummarySection>>(emptySection);
  const [distributions, setDistributions] =
    useState<LocationSectionState<HqLocationAnalyticsDistributionsSection>>(emptySection);
  const [provinces, setProvinces] =
    useState<LocationSectionState<HqLocationAnalyticsProvincesSection>>(emptySection);
  const [timeSeries, setTimeSeries] =
    useState<LocationSectionState<HqLocationAnalyticsTimeSeriesSection>>(emptySection);
  const [majors, setMajors] = useState<LocationSectionState<HqLocationAnalyticsDetailsSection>>(emptySection);
  const [activityFields, setActivityFields] =
    useState<LocationSectionState<HqLocationAnalyticsDetailsSection>>(emptySection);

  const gens = useRef({
    summary: 0,
    distributions: 0,
    provinces: 0,
    timeSeries: 0,
    majors: 0,
    activity: 0,
  });

  const filterKey = useMemo(
    () => JSON.stringify({ ...filterParams, bucket }),
    [filterParams, bucket],
  );

  const params = useMemo(
    () => ({ ...filterParams, bucket: bucket as HqLocationAnalyticsFilterParams['bucket'] }),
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

    void fetchHqLocationAnalyticsSummary(params)
      .then((data) => {
        if (gens.current.summary !== sId) return;
        setSummary({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.summary !== sId) return;
        setSummary({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در خلاصه',
          data: null,
        });
      });

    void fetchHqLocationAnalyticsDistributions(params)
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

    void fetchHqLocationAnalyticsProvinces(params)
      .then((data) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.provinces !== pId) return;
        setProvinces({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در استان‌ها',
          data: null,
        });
      });

    void fetchHqLocationAnalyticsSectionTimeSeries(params)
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
    void fetchHqLocationAnalyticsDetails({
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
        setMajors({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در جزئیات رشته',
          data: null,
        });
      });
  }, [params, majorsLimit]);

  const reloadActivity = useCallback(() => {
    gens.current.activity += 1;
    const id = gens.current.activity;
    setActivityFields({ loading: true, error: null, data: null });
    void fetchHqLocationAnalyticsDetails({
      ...params,
      kind: 'activityFields',
      limit: activityLimit === 0 ? null : activityLimit,
      all: activityLimit === 0,
    })
      .then((data) => {
        if (gens.current.activity !== id) return;
        setActivityFields({ loading: false, error: null, data });
      })
      .catch((e) => {
        if (gens.current.activity !== id) return;
        setActivityFields({
          loading: false,
          error: e instanceof Error ? e.message : 'خطا در زمینه کاری',
          data: null,
        });
      });
  }, [params, activityLimit]);

  useEffect(() => {
    reloadCore();
  }, [reloadCore, filterKey]);

  useEffect(() => {
    reloadMajors();
  }, [reloadMajors]);

  useEffect(() => {
    reloadActivity();
  }, [reloadActivity]);

  const reloadAll = useCallback(() => {
    reloadCore();
    reloadMajors();
    reloadActivity();
  }, [reloadCore, reloadMajors, reloadActivity]);

  const anyLoading =
    summary.loading ||
    distributions.loading ||
    provinces.loading ||
    timeSeries.loading ||
    majors.loading ||
    activityFields.loading;

  const mergedForExport = useMemo((): HqLocationAnalyticsReportData | null => {
    if (!summary.data || !provinces.data) return null;
    return {
      generatedAt: summary.data.generatedAt,
      window: summary.data.window,
      totalsAllInWindow: summary.data.totalsAllInWindow,
      summary: summary.data.summary,
      participation: summary.data.participation,
      byProvince: provinces.data.byProvince,
      byRegion: [],
      bySchool: [],
      byOrgType: distributions.data?.byOrgType ?? [],
      byAcademicYear: distributions.data?.byAcademicYear ?? [],
      byMajor: majors.data?.byMajor ?? [],
      byActivityField: activityFields.data?.byActivityField ?? [],
      timeBuckets: timeSeries.data?.timeBuckets ?? [],
      meta: summary.data.meta,
    };
  }, [summary.data, provinces.data, distributions.data, majors.data, activityFields.data, timeSeries.data]);

  return {
    summary,
    distributions,
    provinces,
    timeSeries,
    majors,
    activityFields,
    anyLoading,
    mergedForExport,
    reloadAll,
  };
}
