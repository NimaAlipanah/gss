import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Autocomplete,
  Backdrop,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { toPng } from 'html-to-image';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchHqInternshipAnalyticsDetails,
  fetchHqInternshipAnalyticsNationwideExport,
  fetchHqInternshipAnalyticsProvinceTimeSeries,
  fetchHqInternshipAnalyticsTerritoryBreakdown,
  type HqInternshipAnalyticsBucket,
  type HqInternshipAnalyticsByProvinceRow,
  type HqInternshipAnalyticsByRegionRow,
  type HqInternshipAnalyticsBySchoolRow,
  type HqInternshipAnalyticsReportData,
  type HqInternshipAnalyticsTimeBucketRow,
  type HqInternshipProvinceMapMetricRow,
} from '../../api/hqAnalytics';
import {
  PERMIT_DETAIL_DEFAULT_LIMIT,
  useHqInternshipAnalyticsSections,
} from './useHqInternshipAnalyticsSections';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { useAnalyticsReportGrant } from './useHqAnalyticsAccess';
import { formatOrganUnitCode, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import { isOrgDescendant } from '../../utils/hqOrgPath';
import {
  formatInternshipAnalyticsTimeBucketLabel,
  sumInternshipAnalyticsTimeBuckets,
} from '../../utils/hqInternshipAnalyticsTimeLabels';
import {
  downloadPermitAnalyticsWorkbook,
  downloadPermitDetailWorkbook,
  type PermitDetailExcelRow,
} from '../../utils/hqReportWorkbooks';
import { ACADEMIC_YEAR_OPTIONS, ANALYTICS_TIME_BUCKET_OPTIONS, PERIOD_LABELS, LOCATION_LABELS, STUDENT_GENDER_LABELS } from '../../constants';
import { ExcelIcon } from '../../components/icons/ExcelIcon';
import {
  hqAnalyticsExcelIconButtonSx,
  hqAnalyticsOutlinedActionIconButtonSx,
  hqWorkflowCardTopInsetBarSx,
  hqWorkflowRtlDataTableSx,
} from './hqWorkflowUiStyles';
import { HqInternshipIranProvinceMapPanel } from './HqInternshipIranProvinceMapPanel';
import { HqAnalyticsDistributionCard, type AnalyticsDistributionSegment } from './HqAnalyticsDistributionCard';
import {
  expandHqAnalyticsBarChartsForExport,
  HQ_ANALYTICS_BAR_CHART_MARGIN,
  HQ_ANALYTICS_BAR_X_AXIS_HEIGHT,
  HqAnalyticsBarChartCategoryTick,
  HqAnalyticsBarChartScroller,
  waitForChartLayout,
  type HqAnalyticsBarChartCategoryTickProps,
} from './hqAnalyticsBarChartUi';
import { formatPersianDateTime } from '../../utils/persianDigits';
import { JalaliDatePicker } from '../../components/JalaliDatePicker';

function organUnitSubtitle(localId?: string | null): string | undefined {
  const code = formatOrganUnitCode(localId);
  return code ? `کد واحد: ${code}` : undefined;
}

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function academicYearLabel(value: string): string {
  const v = String(value ?? '').trim();
  if (!v || v === 'نامشخص') return 'نامشخص';
  return ACADEMIC_YEAR_OPTIONS.find((o) => o.value === v)?.label || v;
}

function truncateChartLabel(text: string, max = 22): string {
  const t = String(text ?? '').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function pct(part: number, total: number): string {
  if (total <= 0) return '۰';
  return ((100 * part) / total).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

type DrillScope = 'province' | 'region' | 'school';

function SectionShell({
  loading,
  error,
  minHeight = 120,
  children,
}: {
  loading: boolean;
  error: string | null;
  minHeight?: number;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <Box sx={{ minHeight, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, py: 3 }}>
        <CircularProgress size={28} />
        <Typography variant="caption" color="text.secondary">
          در حال بارگذاری این بخش…
        </Typography>
      </Box>
    );
  }
  if (error) {
    return (
      <Alert severity="warning" variant="outlined" sx={{ my: 1 }}>
        {error}
      </Alert>
    );
  }
  return <>{children}</>;
}

function StatTile(
{
  title,
  value,
  subtitle,
  accent,
}: {
  title: string;
  value: number;
  subtitle?: string;
  accent: string;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, borderTop: `3px solid ${accent}`, height: '100%' }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700}>
        {title}
      </Typography>
      <Typography variant="h5" fontWeight={900} sx={{ my: 0.5 }}>
        {value.toLocaleString('fa-IR')}
      </Typography>
      {subtitle ? (
        <Typography variant="caption" color="text.secondary">
          {subtitle}
        </Typography>
      ) : null}
    </Paper>
  );
}

function filterByProvince(data: HqInternshipAnalyticsReportData, provincePath: string): HqInternshipAnalyticsReportData {
  const byProvince = data.byProvince.filter((r) => r.provincePath === provincePath);
  const s = byProvince[0];
  const summary: HqInternshipAnalyticsReportData['summary'] = s
    ? {
        ...data.summary,
        cohortPermitRequests: s.permitRequests,
        issued: s.issued,
        rejected: s.rejected,
        managerPending: s.managerPending,
        regionReview: s.regionReview,
        provinceReview: s.provinceReview,
        hqReview: s.hqReview,
        workflowOther: s.workflowOther,
        inWorkflow: s.inWorkflow,
        grade11: s.grade11,
        grade12: s.grade12,
      }
    : {
        ...data.summary,
        cohortPermitRequests: 0,
        issued: 0,
        rejected: 0,
        managerPending: 0,
        regionReview: 0,
        provinceReview: 0,
        hqReview: 0,
        workflowOther: 0,
        inWorkflow: 0,
        grade11: 0,
        grade12: 0,
      };
  return {
    ...data,
    totalsAllInWindow: s?.permitRequests ?? 0,
    summary,
    byProvince,
    byRegion: data.byRegion.filter((r) => isOrgDescendant(r.regionPath, provincePath)),
    bySchool: data.bySchool.filter(
      (r) =>
        isOrgDescendant(r.schoolKey, provincePath) ||
        isOrgDescendant(r.regionPath, provincePath) ||
        isOrgDescendant(r.provincePath, provincePath),
    ),
    timeBuckets: [],
  };
}

export function HqInternshipAnalyticsReportPage() {
  const theme = useTheme();
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-analytics');
  const territoryScope = territoryAccess.scope;
  const layer = useAnalyticsReportGrant('permit');
  const exportRef = useRef<HTMLDivElement>(null);
  const [excelExporting, setExcelExporting] = useState(false);
  const [excelExportMessage, setExcelExportMessage] = useState('');
  const [detailTableExcelExporting, setDetailTableExcelExporting] = useState(false);
  const [provinceTimeBuckets, setProvinceTimeBuckets] = useState<HqInternshipAnalyticsTimeBucketRow[] | null>(null);
  const [provinceTimeSeriesLoading, setProvinceTimeSeriesLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [regionsByProvince, setRegionsByProvince] = useState<Record<string, HqInternshipAnalyticsByRegionRow[]>>({});
  const [schoolsByRegion, setSchoolsByRegion] = useState<Record<string, HqInternshipAnalyticsBySchoolRow[]>>({});
  const [drillLoading, setDrillLoading] = useState<'region' | 'school' | null>(null);

  /** پیش‌فرض: کل داده — کاربر در صورت نیاز بازه را محدود می‌کند */
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bucket, setBucket] = useState<HqInternshipAnalyticsBucket>('day');
  const [academicYear, setAcademicYear] = useState('');
  const [periodType, setPeriodType] = useState('');
  const [locationScope, setLocationScope] = useState('');
  const [studentGender, setStudentGender] = useState('');
  const [majorId, setMajorId] = useState('');
  const [majorCatalog, setMajorCatalog] = useState<Array<{ id: string; title: string }>>([]);
  const [majorsLimit, setMajorsLimit] = useState(PERMIT_DETAIL_DEFAULT_LIMIT);
  const [branchesLimit, setBranchesLimit] = useState(PERMIT_DETAIL_DEFAULT_LIMIT);
  const [drillScope, setDrillScope] = useState<DrillScope>('province');
  const [drillProvincePath, setDrillProvincePath] = useState('');
  const [drillRegionPath, setDrillRegionPath] = useState('');
  const [drillSchoolKey, setDrillSchoolKey] = useState('');
  const [selectedProvincePath, setSelectedProvincePath] = useState('');

  const breakdownQueryKey = useMemo(
    () =>
      `${from}|${to}|${bucket}|${academicYear}|${periodType}|${locationScope}|${studentGender}|${majorId}`,
    [from, to, bucket, academicYear, periodType, locationScope, studentGender, majorId],
  );

  const scopeProvincePath = drillProvincePath || selectedProvincePath || '';
  const scopeRegionPath = drillRegionPath || '';
  const scopeSchoolCode = drillSchoolKey || '';
  const territoryScoped = Boolean(scopeProvincePath || scopeRegionPath || scopeSchoolCode);

  const analyticsFilterParams = useMemo(
    () => ({
      from: from || undefined,
      to: to || undefined,
      academicYear: academicYear || null,
      periodType: periodType || null,
      locationScope: locationScope || null,
      studentGender: studentGender || null,
      majorId: majorId || null,
      provincePath: scopeProvincePath || null,
      regionPath: scopeRegionPath || null,
      schoolCode: scopeSchoolCode || null,
    }),
    [
      from,
      to,
      academicYear,
      periodType,
      locationScope,
      studentGender,
      majorId,
      scopeProvincePath,
      scopeRegionPath,
      scopeSchoolCode,
    ],
  );

  /** فیلترهای غیرقلمرو برای دریل‌داون جدول (مسیر parent جدا ست می‌شود) */
  const baseAnalyticsFilterParams = useMemo(() => {
    const { provincePath: _p, regionPath: _r, schoolCode: _s, ...rest } = analyticsFilterParams;
    return rest;
  }, [analyticsFilterParams]);

  useEffect(() => {
    if (territoryScope.actor === 'province' && territoryScope.provincePath) {
      setSelectedProvincePath(territoryScope.provincePath);
    } else if (territoryScope.actor === 'region' && territoryScope.regionPath && layer.allowsSchool) {
      setSelectedProvincePath(territoryScope.provincePath || '');
      setDrillRegionPath(territoryScope.regionPath);
      setDrillScope('school');
    }
  }, [territoryScope.actor, territoryScope.provincePath, territoryScope.regionPath, layer.allowsSchool]);

  const {
    summary: summarySec,
    distributions: distSec,
    provinces: provSec,
    timeSeries: timeSec,
    majors: majorsSec,
    branches: branchesSec,
    anyLoading,
    mergedForExport,
    reloadAll,
  } = useHqInternshipAnalyticsSections(analyticsFilterParams, bucket, majorsLimit, branchesLimit);

  const data = mergedForExport;
  const exportReady = Boolean(
    mergedForExport && distSec.data && timeSec.data && majorsSec.data && branchesSec.data && !majorsSec.loading && !branchesSec.loading,
  );

  useEffect(() => {
    const rows = majorsSec.data?.byMajor;
    if (!majorId && rows?.length) {
      setMajorCatalog(
        rows.map((m) => ({ id: m.majorId, title: m.majorTitle })).sort((a, b) => a.title.localeCompare(b.title, 'fa')),
      );
    }
  }, [majorsSec.data, majorId]);

  useEffect(() => {
    setRegionsByProvince({});
    setSchoolsByRegion({});
    setProvinceTimeBuckets(null);
    setDrillScope('province');
    setDrillProvincePath('');
    setDrillRegionPath('');
    setDrillSchoolKey('');
  }, [breakdownQueryKey]);

  useEffect(() => {
    /** با اسکوپ سروری، سری زمانی سکشن اصلی همان قلمرو را دارد */
    if (!selectedProvincePath || territoryScoped) {
      setProvinceTimeBuckets(null);
      setProvinceTimeSeriesLoading(false);
      return;
    }

    let cancelled = false;
    setProvinceTimeSeriesLoading(true);
    void fetchHqInternshipAnalyticsProvinceTimeSeries({
      ...baseAnalyticsFilterParams,
      provincePath: selectedProvincePath,
      bucket,
    })
      .then((rows) => {
        if (!cancelled) setProvinceTimeBuckets(rows);
      })
      .catch((e) => {
        if (!cancelled) {
          setProvinceTimeBuckets([]);
          setErr(e instanceof Error ? e.message : 'خطا در بارگذاری سری زمانی استان');
        }
      })
      .finally(() => {
        if (!cancelled) setProvinceTimeSeriesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProvincePath, territoryScoped, bucket, breakdownQueryKey, baseAnalyticsFilterParams]);

  useEffect(() => {
    if (!layer.allowsRegion || !drillProvincePath) return;
    if (regionsByProvince[drillProvincePath]) return;

    let cancelled = false;
    setDrillLoading((cur) => (cur === 'school' ? 'school' : 'region'));
    void fetchHqInternshipAnalyticsTerritoryBreakdown({
      ...baseAnalyticsFilterParams,
      level: 'region',
      provincePath: drillProvincePath,
    })
      .then((rows) => {
        if (cancelled) return;
        setRegionsByProvince((prev) => ({ ...prev, [drillProvincePath]: rows }));
      })
      .catch((e) => {
        if (cancelled) return;
        setErr(e instanceof Error ? e.message : 'خطا در بارگذاری مناطق');
      })
      .finally(() => {
        if (!cancelled) setDrillLoading((cur) => (cur === 'region' ? null : cur));
      });

    return () => {
      cancelled = true;
    };
  }, [layer.allowsRegion, drillProvincePath, breakdownQueryKey, baseAnalyticsFilterParams, regionsByProvince]);

  useEffect(() => {
    if (!layer.allowsSchool || !drillRegionPath) return;
    if (schoolsByRegion[drillRegionPath]) return;

    let cancelled = false;
    setDrillLoading('school');
    void fetchHqInternshipAnalyticsTerritoryBreakdown({
      ...baseAnalyticsFilterParams,
      level: 'school',
      regionPath: drillRegionPath,
    })
      .then((rows) => {
        if (cancelled) return;
        setSchoolsByRegion((prev) => ({
          ...prev,
          [drillRegionPath]: rows as HqInternshipAnalyticsBySchoolRow[],
        }));
      })
      .catch((e) => {
        if (cancelled) return;
        setErr(e instanceof Error ? e.message : 'خطا در بارگذاری مدارس');
      })
      .finally(() => {
        if (!cancelled) setDrillLoading((cur) => (cur === 'school' ? null : cur));
      });

    return () => {
      cancelled = true;
    };
  }, [layer.allowsSchool, drillRegionPath, breakdownQueryKey, baseAnalyticsFilterParams, schoolsByRegion]);

  const provinceRows: HqInternshipAnalyticsByProvinceRow[] = provSec.data?.byProvince ?? data?.byProvince ?? [];

  const provinceOptions = useMemo(() => {
    if (!provinceRows.length) return [] as Array<{ path: string; name: string; localId?: string | null }>;
    const map = new Map<string, { name: string; localId?: string | null }>();
    for (const r of provinceRows) {
      const p = String(r.provincePath ?? '').trim();
      if (!p || p === 'نامشخص') continue;
      const n = organTerritoryTitle(r.provinceName, 'استان');
      if (!map.get(p)) map.set(p, { name: n, localId: r.provinceLocalId ?? null });
    }
    return Array.from(map.entries())
      .map(([path, row]) => ({ path, name: row.name, localId: row.localId }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [provinceRows]);

  const provinceFiltered = territoryScoped;
  const selectedProvinceName = useMemo(() => {
    if (!scopeProvincePath) return '';
    return provinceOptions.find((p) => p.path === scopeProvincePath)?.name ?? 'استان انتخاب‌شده';
  }, [scopeProvincePath, provinceOptions]);

  const viewData = useMemo(() => {
    if (!data) return null;
    return {
      ...data,
      timeBuckets: timeSec.data?.timeBuckets ?? data.timeBuckets,
      byMajor: majorsSec.data?.byMajor ?? data.byMajor,
      byBranch: branchesSec.data?.byBranch ?? data.byBranch,
      byAcademicYear: distSec.data?.byAcademicYear ?? data.byAcademicYear,
      byProvince: provinceRows.length ? provinceRows : data.byProvince,
    };
  }, [data, timeSec.data, majorsSec.data, branchesSec.data, distSec.data, provinceRows]);

  const summary = summarySec.data?.summary ?? viewData?.summary;
  const cohort = summary?.cohortPermitRequests ?? 0;

  const mapMetrics: HqInternshipProvinceMapMetricRow[] = useMemo(
    () =>
      (viewData?.byProvince ?? []).map((r) => ({
        provincePath: r.provincePath,
        provinceName: r.provinceName,
        provinceLocalId: r.provinceLocalId ?? null,
        permitRequests: r.permitRequests,
        issued: r.issued,
        rejected: r.rejected,
        inWorkflow: r.inWorkflow,
        managerPending: r.managerPending,
        grade11: r.grade11,
        grade11Issued: r.grade11Issued,
        grade11Rejected: r.grade11Rejected,
        grade12: r.grade12,
        grade12Issued: r.grade12Issued,
        grade12Rejected: r.grade12Rejected,
      })),
    [viewData],
  );

  const gradeDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    const otherGrades = (summary.gradeOther ?? 0) + (summary.grade10 ?? 0);
    return [
      { name: 'پایه یازدهم', value: summary.grade11, fill: theme.palette.primary.main },
      { name: 'پایه دوازدهم', value: summary.grade12, fill: theme.palette.secondary.main },
      ...(otherGrades > 0
        ? [{ name: 'سایر', value: otherGrades, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true }]
        : []),
    ];
  }, [summary, theme]);

  const academicYearDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    const rows = viewData?.byAcademicYear ?? [];
    if (!rows.length) return [];
    const palette = [
      theme.palette.primary.main,
      theme.palette.secondary.main,
      theme.palette.info.main,
      theme.palette.success.main,
      theme.palette.warning.main,
    ];
    return rows.map((r, idx) => ({
      name: academicYearLabel(r.academicYear),
      value: r.permitRequests,
      fill: palette[idx % palette.length],
    }));
  }, [viewData, theme]);

  const branchBarData = useMemo(
    () =>
      (viewData?.byBranch ?? [])
        .filter((b) => b.branchTitle && b.branchTitle !== 'نامشخص')
        .map((b) => ({
          name: truncateChartLabel(b.branchTitle, 18),
          fullName: b.branchTitle,
          requests: b.permitRequests,
          issued: b.issued,
        }))
        .sort((a, b) => b.requests - a.requests),
    [viewData],
  );

  const branchUnknownCount = useMemo(() => {
    const unknown = (viewData?.byBranch ?? []).find((b) => b.branchTitle === 'نامشخص');
    return unknown?.permitRequests ?? summary?.branchUnknown ?? 0;
  }, [viewData, summary]);

  const periodDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: PERIOD_LABELS.during_year || 'ضمن سال', value: summary.periodDuringYear, fill: theme.palette.primary.main },
      { name: PERIOD_LABELS.summer || 'تابستان', value: summary.periodSummer, fill: theme.palette.warning.main },
      { name: 'نامشخص', value: summary.periodUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true },
    ];
  }, [summary, theme]);

  const locationDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: LOCATION_LABELS.inside_school || 'داخل هنرستان', value: summary.locationInside, fill: theme.palette.info.main },
      { name: LOCATION_LABELS.outside_school || 'خارج هنرستان', value: summary.locationOutside, fill: theme.palette.success.main },
      { name: 'نامشخص', value: summary.locationUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true },
    ];
  }, [summary, theme]);

  const genderDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: 'دخترانه', value: summary.genderFemale, fill: theme.palette.secondary.main },
      { name: 'پسرانه', value: summary.genderMale, fill: theme.palette.primary.main },
      { name: STUDENT_GENDER_LABELS.both || 'مختلط', value: summary.genderBoth, fill: theme.palette.info.dark },
      { name: 'نامشخص', value: summary.genderUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true },
    ].filter((s) => s.value > 0);
  }, [summary, theme]);

  const majorBarData = useMemo(
    () =>
      (viewData?.byMajor ?? [])
        .slice(0, 24)
        .map((m) => ({
          name: truncateChartLabel(m.majorTitle, 26),
          fullName: m.majorTitle,
          requests: m.permitRequests,
          issued: m.issued,
        }))
        .sort((a, b) => b.requests - a.requests),
    [viewData],
  );

  const majorColumnBarData = useMemo(
    () => majorBarData.slice(0, 16),
    [majorBarData],
  );

  const statusDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    const issued = summary.issued;
    const rejected = summary.rejected;
    const manager = summary.managerPending;
    const region = summary.regionReview;
    const province = summary.provinceReview;
    const hq = summary.hqReview;
    const other = summary.workflowOther ?? Math.max(0, cohort - issued - rejected - manager - region - province - hq);
    return [
      { name: 'مجوز صادرشده', value: issued, fill: theme.palette.success.main },
      { name: 'رد شده', value: rejected, fill: theme.palette.error.main },
      { name: 'اصلاح مدیر', value: manager, fill: theme.palette.warning.main },
      { name: 'بررسی منطقه', value: region, fill: theme.palette.info.light },
      { name: 'بررسی استان', value: province, fill: theme.palette.info.main },
      { name: 'بررسی ستاد', value: hq, fill: theme.palette.secondary.main },
      { name: 'سایر مراحل', value: other, fill: alpha(theme.palette.text.primary, 0.2), isUnknown: true },
    ];
  }, [summary, cohort, theme]);

  const timeSeries = useMemo(
    () =>
      (viewData?.timeBuckets ?? []).map((b) => ({
        label: formatInternshipAnalyticsTimeBucketLabel(b.start, viewData?.window.bucket ?? 'day'),
        n: b.permitRequests,
      })),
    [viewData],
  );

  const timeSeriesTotal = sumInternshipAnalyticsTimeBuckets(viewData?.timeBuckets);

  const provinceBarData = useMemo(
    () =>
      provinceRows
        .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
        .map((r) => ({
          name: organTerritoryTitle(r.provinceName, r.provincePath),
          n: r.permitRequests,
          issued: r.issued,
        }))
        .sort((a, b) => b.n - a.n),
    [provinceRows],
  );

  const regionsInSelectedProvince = useMemo(() => {
    if (!drillProvincePath) return [];
    return regionsByProvince[drillProvincePath] ?? [];
  }, [drillProvincePath, regionsByProvince]);

  const regionOptionsForDrill = useMemo(
    () =>
      regionsInSelectedProvince.map((r) => ({
        path: r.regionPath,
        name: organTerritoryTitle(r.regionName, 'منطقه'),
        localId: r.regionLocalId ?? null,
      })),
    [regionsInSelectedProvince],
  );

  const schoolsInSelectedRegion = useMemo(() => {
    if (!drillRegionPath) return [];
    return schoolsByRegion[drillRegionPath] ?? [];
  }, [drillRegionPath, schoolsByRegion]);

  const barRows = useMemo(() => {
    if (!viewData) return [];
    if (drillScope === 'province') {
      return viewData.byProvince.map((r) => ({
        key: r.provincePath,
        name: organTerritoryTitle(r.provinceName, r.provincePath),
        requests: r.permitRequests,
        issued: r.issued,
      }));
    }
    if (drillScope === 'region') {
      if (!drillProvincePath) return [];
      return regionsInSelectedProvince.map((r) => ({
        key: r.regionPath,
        name: organTerritoryTitle(r.regionName, r.regionPath),
        requests: r.permitRequests,
        issued: r.issued,
      }));
    }
    if (!drillRegionPath) return [];
    return schoolsInSelectedRegion.map((r) => ({
      key: r.schoolKey,
      name: organTerritoryTitle(r.schoolName, r.schoolKey),
      requests: r.permitRequests,
      issued: r.issued,
    }));
  }, [viewData, drillScope, drillProvincePath, regionsInSelectedProvince, drillRegionPath, schoolsInSelectedRegion]);

  const detailRows = useMemo(() => {
    const mapUnitCode = (localId?: string | null) => formatOrganUnitCode(localId) ?? '';
    const workflowFields = (r: {
      managerPending: number;
      regionReview: number;
      provinceReview: number;
      hqReview: number;
      workflowOther: number;
      inWorkflow: number;
      permitRequests: number;
      issued: number;
      rejected: number;
    }) => ({
      permitRequests: r.permitRequests,
      issued: r.issued,
      rejected: r.rejected,
      managerPending: r.managerPending,
      regionReview: r.regionReview,
      provinceReview: r.provinceReview,
      hqReview: r.hqReview,
      workflowOther: r.workflowOther,
      inWorkflow: r.inWorkflow,
    });
    if (drillScope === 'province') {
      return provinceRows
        .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
        .map((r) => ({
          key: r.provincePath,
          title: organTerritoryTitle(r.provinceName, r.provincePath),
          subtitle: organUnitSubtitle(r.provinceLocalId),
          unitCode: mapUnitCode(r.provinceLocalId),
          ...workflowFields(r),
          drillable: true as const,
        }))
        .sort((a, b) => b.permitRequests - a.permitRequests || b.issued - a.issued);
    }
    if (drillScope === 'region') {
      return regionsInSelectedProvince
        .map((r) => ({
          key: r.regionPath,
          title: organTerritoryTitle(r.regionName, r.regionPath),
          subtitle: organUnitSubtitle(r.regionLocalId),
          unitCode: mapUnitCode(r.regionLocalId),
          ...workflowFields(r),
          drillable: true as const,
        }))
        .sort((a, b) => b.permitRequests - a.permitRequests || b.issued - a.issued);
    }
    return schoolsInSelectedRegion
      .map((r) => ({
        key: r.schoolKey,
        title: organTerritoryTitle(r.schoolName, r.schoolKey),
        subtitle: organUnitSubtitle(r.schoolLocalId),
        unitCode: mapUnitCode(r.schoolLocalId),
        ...workflowFields(r),
        drillable: true as const,
      }))
      .sort((a, b) => b.permitRequests - a.permitRequests || b.issued - a.issued);
  }, [drillScope, provinceRows, regionsInSelectedProvince, schoolsInSelectedRegion]);

  const renderBarCategoryTick = useCallback(
    (props: HqAnalyticsBarChartCategoryTickProps) => (
      <HqAnalyticsBarChartCategoryTick {...props} fill={theme.palette.text.secondary} />
    ),
    [theme.palette.text.secondary],
  );

  const drillProvinceName = useMemo(() => {
    if (!drillProvincePath) return '';
    return provinceOptions.find((x) => x.path === drillProvincePath)?.name ?? organTerritoryTitle(null, drillProvincePath);
  }, [drillProvincePath, provinceOptions]);

  const drillRegionName = useMemo(() => {
    if (!drillRegionPath) return '';
    const row = regionsInSelectedProvince.find((r) => r.regionPath === drillRegionPath);
    return organTerritoryTitle(row?.regionName, drillRegionPath);
  }, [drillRegionPath, regionsInSelectedProvince]);

  const territoryScopeTitle = useMemo(() => {
    if (scopeSchoolCode) {
      const school = schoolsInSelectedRegion.find((r) => r.schoolKey === scopeSchoolCode);
      return organTerritoryTitle(school?.schoolName, scopeSchoolCode);
    }
    if (scopeRegionPath) {
      const region = regionsInSelectedProvince.find((r) => r.regionPath === scopeRegionPath);
      return organTerritoryTitle(region?.regionName, scopeRegionPath);
    }
    if (scopeProvincePath) return selectedProvinceName;
    return '';
  }, [
    scopeSchoolCode,
    scopeRegionPath,
    scopeProvincePath,
    selectedProvinceName,
    schoolsInSelectedRegion,
    regionsInSelectedProvince,
  ]);

  const openDrillProvince = useCallback((path: string) => {
    if (!layer.allowsRegion) return;
    setSelectedProvincePath(path);
    setDrillProvincePath(path);
    setDrillRegionPath('');
    setDrillSchoolKey('');
    setDrillScope('region');
  }, [layer.allowsRegion]);

  const openDrillRegion = useCallback((path: string) => {
    if (!layer.allowsSchool) return;
    setDrillRegionPath(path);
    setDrillSchoolKey('');
    setDrillScope('school');
  }, [layer.allowsSchool]);

  const openDrillSchool = useCallback((path: string) => {
    setDrillSchoolKey(path);
    setDrillScope('school');
  }, []);

  const onDrillRowClick = useCallback(
    (key: string) => {
      if (drillScope === 'province') openDrillProvince(key);
      else if (drillScope === 'region') openDrillRegion(key);
      else if (drillScope === 'school') openDrillSchool(key);
    },
    [drillScope, openDrillProvince, openDrillRegion, openDrillSchool],
  );

  const downloadExcel = useCallback(async () => {
    if (!viewData) return;
    setExcelExporting(true);
    setExcelExportMessage(
      provinceFiltered && selectedProvinceName
        ? `در حال دریافت آمار مناطق و مدارس استان ${selectedProvinceName}…`
        : 'در حال دریافت آمار مناطق، مدارس و جزئیات کامل…',
    );
    setErr(null);
    try {
      const exportFilters = { ...analyticsFilterParams, bucket };
      const nationwidePromise = layer.allowsSchool
        ? fetchHqInternshipAnalyticsNationwideExport({
            ...analyticsFilterParams,
            provincePath: provinceFiltered ? selectedProvincePath : undefined,
          })
        : Promise.resolve({ byRegion: viewData.byRegion ?? [], bySchool: [] as HqInternshipAnalyticsBySchoolRow[] });
      const [nationwide, majorsFull, branchesFull] = await Promise.all([
        nationwidePromise,
        fetchHqInternshipAnalyticsDetails({ ...exportFilters, kind: 'majors', all: true, limit: null }),
        fetchHqInternshipAnalyticsDetails({ ...exportFilters, kind: 'branches', all: true, limit: null }),
      ]);
      setExcelExportMessage('در حال ساخت فایل اکسل…');
      await downloadPermitAnalyticsWorkbook({
        viewData: {
          ...viewData,
          byMajor: majorsFull.byMajor,
          byBranch: branchesFull.byBranch,
        },
        regionRows: nationwide.byRegion,
        schoolRows: nationwide.bySchool,
        provinceFilterLabel: selectedProvinceName || 'کل کشور',
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خروجی اکسل انجام نشد');
    } finally {
      setExcelExporting(false);
      setExcelExportMessage('');
    }
  }, [viewData, selectedProvinceName, selectedProvincePath, provinceFiltered, analyticsFilterParams, bucket, layer.allowsSchool]);

  const downloadDetailTableExcel = useCallback(async () => {
    if (detailRows.length === 0) return;
    setDetailTableExcelExporting(true);
    setErr(null);
    try {
      const toExcelRow = (
        title: string,
        unitCode: string,
        r: {
          permitRequests: number;
          issued: number;
          rejected: number;
          inWorkflow: number;
          managerPending?: number;
          regionReview?: number;
          provinceReview?: number;
          hqReview?: number;
          workflowOther?: number;
        },
      ): PermitDetailExcelRow => ({
        title,
        unitCode,
        permitRequests: r.permitRequests,
        issued: r.issued,
        rejected: r.rejected,
        managerPending: r.managerPending ?? 0,
        regionReview: r.regionReview ?? 0,
        provinceReview: r.provinceReview ?? 0,
        hqReview: r.hqReview ?? 0,
        workflowOther: r.workflowOther ?? 0,
        inWorkflow: r.inWorkflow,
      });

      let rows: PermitDetailExcelRow[] = detailRows.map((r) =>
        toExcelRow(r.title, r.unitCode, r),
      );

      if (layer.allowsRegion && rows.length === 0 && drillScope === 'region' && drillProvincePath) {
        const fetched =
          regionsByProvince[drillProvincePath] ??
          (await fetchHqInternshipAnalyticsTerritoryBreakdown({
            ...baseAnalyticsFilterParams,
            level: 'region',
            provincePath: drillProvincePath,
          }));
        setRegionsByProvince((prev) =>
          prev[drillProvincePath] ? prev : { ...prev, [drillProvincePath]: fetched },
        );
        rows = fetched.map((r) =>
          toExcelRow(organTerritoryTitle(r.regionName, r.regionPath), formatOrganUnitCode(r.regionLocalId) ?? '', r),
        );
      }

      if (layer.allowsSchool && rows.length === 0 && drillScope === 'school' && drillRegionPath) {
        const fetched =
          schoolsByRegion[drillRegionPath] ??
          (await fetchHqInternshipAnalyticsTerritoryBreakdown({
            ...baseAnalyticsFilterParams,
            level: 'school',
            regionPath: drillRegionPath,
          }));
        setSchoolsByRegion((prev) =>
          prev[drillRegionPath] ? prev : { ...prev, [drillRegionPath]: fetched },
        );
        rows = fetched.map((r) =>
          toExcelRow(organTerritoryTitle(r.schoolName, r.schoolKey), formatOrganUnitCode(r.schoolLocalId) ?? '', r),
        );
      }

      if (rows.length === 0) {
        setErr('داده‌ای برای خروجی اکسل جدول تفصیلی نیست');
        return;
      }

      await downloadPermitDetailWorkbook(rows, drillScope);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خروجی اکسل جدول انجام نشد');
    } finally {
      setDetailTableExcelExporting(false);
    }
  }, [
    detailRows,
    drillScope,
    drillProvincePath,
    drillRegionPath,
    regionsByProvince,
    schoolsByRegion,
    analyticsFilterParams,
    layer.allowsRegion,
    layer.allowsSchool,
  ]);

  const downloadImage = useCallback(async () => {
    const node = exportRef.current;
    if (!node) return;
    const restoreCharts = expandHqAnalyticsBarChartsForExport(node);
    try {
      await waitForChartLayout();
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: theme.palette.background.default,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `hq-internship-analytics-${ymd(new Date())}.png`;
      a.click();
    } catch {
      setErr('ذخیرهٔ تصویر انجام نشد؛ مرورگر یا محدودیت CORS را بررسی کنید.');
    } finally {
      restoreCharts();
    }
  }, [theme.palette.background.default]);

  if (!territoryAccess.canView) {
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        دسترسی به گزارش تحلیلی برای نقش فعال شما فعال نیست.
      </Alert>
    );
  }

  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: '100%',
        p: { xs: 1.5, md: 2.5 },
        maxWidth: 1400,
        mx: 'auto',
        bgcolor: alpha(theme.palette.primary.main, 0.03),
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 2,
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.background.paper, 1)} 55%)`,
        }}
      >
        <Stack gap={1.25}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
            <Stack direction="row" gap={1} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
              <InsightsOutlinedIcon color="primary" sx={{ fontSize: { xs: 26, md: 30 }, flexShrink: 0 }} />
              <Typography variant="overline" color="primary" fontWeight={800} sx={{ lineHeight: 1.35 }}>
                گزارش تحلیلی ستاد
              </Typography>
            </Stack>
            <Stack direction="row" gap={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
              <Tooltip title="بروزرسانی">
                <span>
                  <IconButton
                    size="small"
                    aria-label="بروزرسانی"
                    onClick={() => reloadAll()}
                    disabled={anyLoading}
                    sx={hqAnalyticsOutlinedActionIconButtonSx(theme)}
                  >
                    <RefreshOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip
                title={
                  excelExporting
                    ? excelExportMessage || 'در حال آماده‌سازی اکسل…'
                    : 'خروجی اکسل کامل با نمودار، عدد و شیت راست‌به‌چپ'
                }
              >
                <span>
                  <IconButton
                    size="small"
                    aria-label="خروجی اکسل گزارش"
                    onClick={() => void downloadExcel()}
                    disabled={!exportReady || excelExporting}
                    sx={hqAnalyticsExcelIconButtonSx()}
                  >
                    <ExcelIcon sx={{ fontSize: 22 }} />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="خروجی تصویر">
                <span>
                  <IconButton
                    size="small"
                    aria-label="خروجی تصویر"
                    onClick={() => void downloadImage()}
                    disabled={!exportReady}
                    sx={hqAnalyticsOutlinedActionIconButtonSx(theme)}
                  >
                    <ImageOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Stack>
          </Stack>
          <Typography variant="h5" component="h1" fontWeight={900} sx={{ lineHeight: 1.3 }}>
            مجوز دوره کارآموزی — گزارش تحلیلی ستاد
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 640, lineHeight: 1.7 }}>
            نمای مدیر سیستم — آمار درخواست‌ها و مجوزهای صادرشده به تفکیک استان، شاخه حرفه‌ای، رشته (سیدا)، پایه، سال تحصیلی و ساعت دوره
          </Typography>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
          فیلترهای گزارش
        </Typography>
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <JalaliDatePicker label="از تاریخ" value={from} onChange={setFrom} />
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <JalaliDatePicker label="تا تاریخ" value={to} onChange={setTo} />
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <FormControl fullWidth size="small">
              <InputLabel id="analytics-time-bucket">گروه‌بندی نمودار روند</InputLabel>
              <Select
                labelId="analytics-time-bucket"
                label="گروه‌بندی نمودار روند"
                value={bucket}
                onChange={(e) => setBucket(e.target.value as HqInternshipAnalyticsBucket)}
              >
                {ANALYTICS_TIME_BUCKET_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <FormControl fullWidth size="small">
              <InputLabel id="analytics-academic-year">سال تحصیلی</InputLabel>
              <Select
                labelId="analytics-academic-year"
                label="سال تحصیلی"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
              >
                <MenuItem value="">همه سال‌ها</MenuItem>
                {ACADEMIC_YEAR_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <FormControl fullWidth size="small">
              <InputLabel>نوع دوره</InputLabel>
              <Select label="نوع دوره" value={periodType} onChange={(e) => setPeriodType(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="during_year">ضمن سال</MenuItem>
                <MenuItem value="summer">تابستان</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <FormControl fullWidth size="small">
              <InputLabel>محل اجرا</InputLabel>
              <Select label="محل اجرا" value={locationScope} onChange={(e) => setLocationScope(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="inside_school">داخل هنرستان</MenuItem>
                <MenuItem value="outside_school">خارج هنرستان</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={4} lg={3}>
            <FormControl fullWidth size="small">
              <InputLabel>نوع مدرسه</InputLabel>
              <Select label="نوع مدرسه" value={studentGender} onChange={(e) => setStudentGender(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="male">پسرانه</MenuItem>
                <MenuItem value="female">دخترانه</MenuItem>
                <MenuItem value="both">مختلط</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={6} lg={4}>
            <Autocomplete
              fullWidth
              size="small"
              options={majorCatalog}
              getOptionLabel={(o) => o.title}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              value={majorCatalog.find((m) => m.id === majorId) ?? null}
              onChange={(_, v) => setMajorId(v?.id || '')}
              renderInput={(params) => <TextField {...params} label="رشته (سیدا)" placeholder="همه رشته‌ها" />}
            />
          </Grid>
          {territoryScope.canPickProvince ? (
            <Grid item xs={12} sm={6} md={6} lg={4}>
              <Autocomplete
                fullWidth
                size="small"
                options={provinceOptions}
                getOptionLabel={(o) => {
                  const code = formatOrganUnitCode(o.localId);
                  return code ? `${o.name} — کد ${code}` : o.name;
                }}
                isOptionEqualToValue={(a, b) => a.path === b.path}
                value={provinceOptions.find((p) => p.path === selectedProvincePath) ?? null}
                onChange={(_, v) => {
                  const path = v?.path || '';
                  setSelectedProvincePath(path);
                  if (path && layer.allowsRegion) {
                    setDrillProvincePath(path);
                    setDrillRegionPath('');
                    setDrillSchoolKey('');
                    setDrillScope('region');
                  } else {
                    setDrillProvincePath('');
                    setDrillRegionPath('');
                    setDrillSchoolKey('');
                    setDrillScope('province');
                  }
                }}
                renderInput={(params) => <TextField {...params} label="استان" placeholder="همه استان‌ها" />}
              />
            </Grid>
          ) : null}
        </Grid>
      </Paper>

      {anyLoading ? <LinearProgress sx={{ mb: 2 }} /> : null}
      {err ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr(null)}>
          {err}
        </Alert>
      ) : null}

      <>
        <Box ref={exportRef}>
        <SectionShell
          loading={summarySec.loading || (provinceFiltered && provSec.loading)}
          error={summarySec.error || (provinceFiltered ? provSec.error : null)}
          minHeight={160}
        >
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
            <Box sx={hqWorkflowCardTopInsetBarSx(theme, 2)}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                <BarChartOutlinedIcon sx={{ opacity: 0.9 }} />
                <Typography variant="subtitle2" fontWeight={800}>
                  {provinceFiltered ? `شاخص‌های کلیدی — ${territoryScopeTitle}` : 'شاخص‌های کلیدی (کلی)'}
                </Typography>
                <Chip
                  size="small"
                  label={`تولید: ${formatPersianDateTime(summarySec.data?.generatedAt ?? viewData?.generatedAt ?? new Date().toISOString())}`}
                  variant="outlined"
                />
              </Stack>
            </Box>
            <Grid container spacing={1.5} sx={{ mt: 1 }}>
              {!provinceFiltered ? (
                <Grid item xs={12} sm={6} md={4} lg={3}>
                  <StatTile
                    title="همه ردیف‌ها در پنجره"
                    value={summarySec.data?.totalsAllInWindow ?? viewData?.totalsAllInWindow ?? 0}
                    subtitle="هر وضعیت"
                    accent={theme.palette.grey[700]}
                  />
                </Grid>
              ) : null}
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="درخواست مجوز (ارسال مدرسه)" value={cohort} subtitle="جمعیت پایهٔ گزارش" accent={theme.palette.primary.main} />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="مجوز صادرشده" value={summary?.issued ?? 0} subtitle={`${pct(summary?.issued ?? 0, cohort)}٪`} accent={theme.palette.success.main} />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="رد شده" value={summary?.rejected ?? 0} subtitle={`${pct(summary?.rejected ?? 0, cohort)}٪`} accent={theme.palette.error.main} />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="در گردش کار" value={summary?.inWorkflow ?? 0} subtitle={`${pct(summary?.inWorkflow ?? 0, cohort)}٪`} accent={theme.palette.info.main} />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="اصلاح مدیر" value={summary?.managerPending ?? 0} subtitle={`${pct(summary?.managerPending ?? 0, cohort)}٪`} accent={theme.palette.warning.dark} />
              </Grid>
              {(summary?.withCourseHours ?? 0) > 0 ? (
                <>
                  <Grid item xs={12} sm={6} md={4} lg={3}>
                    <StatTile
                      title="میانگین ساعت دوره"
                      value={Math.round(summary?.avgCourseHours ?? 0)}
                      subtitle={`${(summary?.withCourseHours ?? 0).toLocaleString('fa-IR')} مجوز با ساعت ثبت‌شده`}
                      accent={theme.palette.secondary.dark}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={4} lg={3}>
                    <StatTile
                      title="جمع ساعات دوره"
                      value={summary?.totalCourseHours ?? 0}
                      subtitle="مجموع ساعت استاندارد رشته‌ها"
                      accent={theme.palette.info.dark}
                    />
                  </Grid>
                </>
              ) : null}
            </Grid>
          </Paper>
      </SectionShell>

      <SectionShell loading={provSec.loading && !provinceFiltered} error={provSec.error} minHeight={120}>
          {!provinceFiltered && mapMetrics.length > 0 ? (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
                نقشهٔ حرارتی استان‌ها (بر پایهٔ ارسال به مدرسه)
              </Typography>
              <HqInternshipIranProvinceMapPanel metrics={mapMetrics} />
            </Box>
          ) : null}
      </SectionShell>

      <SectionShell loading={summarySec.loading || distSec.loading} error={summarySec.error || distSec.error} minHeight={200}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1, px: 0.5 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              توزیع جمعیت گزارش
            </Typography>
            <Typography variant="caption" color="text.secondary">
              پایهٔ همهٔ درصدها: درخواست‌های مجوز ارسال‌شده به مدرسه
            </Typography>
          </Stack>

          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 0.75, px: 0.5, fontWeight: 700, letterSpacing: 0.5 }}>
            ویژگی‌های درخواست مجوز
          </Typography>
          <Grid container spacing={2} sx={{ mb: 1.5 }}>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="پایه تحصیلی" subtitle="فقط پایه‌های یازدهم و دوازدهم" data={gradeDonut} />
            </Grid>
            {academicYearDonut.length > 0 ? (
              <Grid item xs={12} md={6} lg={4}>
                <HqAnalyticsDistributionCard title="سال تحصیلی" data={academicYearDonut} />
              </Grid>
            ) : null}
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard
                title="نوع مدرسه (جنسیت)"
                subtitle="بر اساس نوع مدرسه در اطلاعات سازمانی — پسرانه / دخترانه / مختلط؛ نه جنسیت تک‌تک هنرجو"
                data={genderDonut}
              />
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="نوع دوره" data={periodDonut} />
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="محل اجرا" data={locationDonut} />
            </Grid>
          </Grid>

          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75, px: 0.5, fontWeight: 700, letterSpacing: 0.5 }}>
            وضعیت پرونده‌ها در گردش کار
          </Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12}>
              <HqAnalyticsDistributionCard
                title="وضعیت در گردش کار (تقریبی)"
                subtitle="مبنا: جمعیت گزارش (ارسال به مدرسه). «سایر مراحل» مجموع وضعیت‌های میانی است."
                data={statusDonut}
              />
            </Grid>
          </Grid>
      </SectionShell>

      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
          <Typography variant="subtitle2" fontWeight={800}>جزئیات رشته‌ها و شاخه‌ها</Typography>
          <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>نمایش رشته</InputLabel>
              <Select label="نمایش رشته" value={majorsLimit} onChange={(e) => setMajorsLimit(Number(e.target.value))}>
                <MenuItem value={10}>۱۰</MenuItem>
                <MenuItem value={20}>۲۰</MenuItem>
                <MenuItem value={50}>۵۰</MenuItem>
                <MenuItem value={0}>همه</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>نمایش شاخه</InputLabel>
              <Select label="نمایش شاخه" value={branchesLimit} onChange={(e) => setBranchesLimit(Number(e.target.value))}>
                <MenuItem value={10}>۱۰</MenuItem>
                <MenuItem value={20}>۲۰</MenuItem>
                <MenuItem value={50}>۵۰</MenuItem>
                <MenuItem value={0}>همه</MenuItem>
              </Select>
            </FormControl>
            <Chip size="small" variant="outlined" label={majorsSec.data ? `رشته: ${(majorsLimit === 0 ? majorsSec.data.totalCount : Math.min(majorsLimit, majorsSec.data.totalCount)).toLocaleString('fa-IR')} از ${majorsSec.data.totalCount.toLocaleString('fa-IR')}` : 'رشته: …'} />
            <Chip size="small" variant="outlined" label={branchesSec.data ? `شاخه: ${(branchesLimit === 0 ? branchesSec.data.totalCount : Math.min(branchesLimit, branchesSec.data.totalCount)).toLocaleString('fa-IR')} از ${branchesSec.data.totalCount.toLocaleString('fa-IR')}` : 'شاخه: …'} />
          </Stack>
        </Stack>
      </Paper>

      <SectionShell loading={majorsSec.loading} error={majorsSec.error} minHeight={160}>
      {majorColumnBarData.length > 0 ? (
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
                نمودار ستونی — درخواست مجوز به تفکیک رشته (برتر)
              </Typography>
              <Box dir="ltr" sx={{ width: '100%', height: 420 }}>
                <ResponsiveContainer>
                  <BarChart data={majorColumnBarData} margin={{ top: 28, right: 12, left: 0, bottom: 100 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fontFamily: 'inherit' }} interval={0} angle={-45} textAnchor="end" height={100} />
                    <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <RechartsTooltip
                      formatter={(v: number) => v.toLocaleString('fa-IR')}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                        return row?.fullName || '';
                      }}
                    />
                    <Legend />
                    <Bar dataKey="requests" name="درخواست مجوز" fill={theme.palette.primary.main} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="requests" position="top" formatter={(v: number) => v.toLocaleString('fa-IR')} style={{ fontSize: 8 }} />
                    </Bar>
                    <Bar dataKey="issued" name="مجوز صادرشده" fill={theme.palette.success.main} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          ) : null}

          {majorBarData.length > 0 ? (
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
                جزئیات رشته‌ها — نمودار میله‌ای (واژه‌نامه سیدا)
              </Typography>
              <Box dir="ltr" sx={{ width: '100%', height: Math.min(520, 40 + majorBarData.length * 28) }}>
                <ResponsiveContainer>
                  <BarChart data={majorBarData} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 10, fontFamily: 'inherit' }} />
                    <RechartsTooltip
                      formatter={(v: number) => v.toLocaleString('fa-IR')}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                        return row?.fullName || '';
                      }}
                    />
                    <Legend />
                    <Bar dataKey="requests" name="درخواست مجوز" fill={theme.palette.primary.main} radius={[0, 4, 4, 0]} />
                    <Bar dataKey="issued" name="مجوز صادرشده" fill={theme.palette.success.main} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
              <TableContainer sx={{ mt: 2 }}>
                <Table size="small" sx={hqWorkflowRtlDataTableSx(theme)}>
                  <TableHead>
                    <TableRow>
                      <TableCell>رشته (سیدا)</TableCell>
                      <TableCell align="left">کد</TableCell>
                      <TableCell align="left">درخواست</TableCell>
                      <TableCell align="left">صادرشده</TableCell>
                      <TableCell align="left">رد شده</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(viewData?.byMajor ?? []).map((m) => (
                      <TableRow key={m.majorId}>
                        <TableCell>{m.majorTitle}</TableCell>
                        <TableCell align="left">{m.majorId}</TableCell>
                        <TableCell align="left">{m.permitRequests.toLocaleString('fa-IR')}</TableCell>
                        <TableCell align="left">{m.issued.toLocaleString('fa-IR')}</TableCell>
                        <TableCell align="left">{m.rejected.toLocaleString('fa-IR')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          ) : null}
      </SectionShell>

      <SectionShell loading={branchesSec.loading} error={branchesSec.error} minHeight={140}>
          {branchBarData.length > 0 ? (
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
              <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1.5 }}>
                <Typography variant="subtitle2" fontWeight={800}>
                  آمار درخواست مجوز به تفکیک شاخه (گروه حرفه‌ای سیدا)
                </Typography>
                {branchUnknownCount > 0 ? (
                  <Typography variant="caption" color="text.secondary">
                    نامشخص: {branchUnknownCount.toLocaleString('fa-IR')} مورد
                  </Typography>
                ) : null}
              </Stack>
              <Box dir="ltr" sx={{ width: '100%', height: Math.max(360, 40 + branchBarData.length * 22) }}>
                <ResponsiveContainer>
                  <BarChart data={branchBarData} margin={{ top: 8, right: 12, left: 0, bottom: 90 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fontFamily: 'inherit' }} interval={0} angle={-45} textAnchor="end" height={90} />
                    <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <RechartsTooltip
                      formatter={(v: number) => v.toLocaleString('fa-IR')}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                        return row?.fullName || '';
                      }}
                    />
                    <Legend />
                    <Bar dataKey="requests" name="درخواست مجوز" fill={theme.palette.primary.main} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="requests" position="top" formatter={(v: number) => v.toLocaleString('fa-IR')} style={{ fontSize: 8 }} />
                    </Bar>
                    <Bar dataKey="issued" name="مجوز صادرشده" fill={theme.palette.success.main} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          ) : null}
      </SectionShell>

      <SectionShell loading={!provinceFiltered && timeSec.loading} error={timeSec.error} minHeight={160}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
              روند زمانی ارسال‌ها ({bucket === 'week' ? 'هفتگی (شنبه–جمعه)' : bucket === 'day' ? 'روزانه' : 'ماهانه'})
              {provinceFiltered ? ` — ${territoryScopeTitle}` : ''}
            </Typography>
            {provinceFiltered && provinceTimeSeriesLoading ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                در حال بارگذاری سری زمانی استان…
              </Typography>
            ) : (
              <>
                <Box dir="ltr" sx={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer>
                    <LineChart data={timeSeries}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                      <Legend />
                      <Line type="monotone" dataKey="n" name="درخواست مجوز" stroke={theme.palette.primary.main} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  جمع نقاط نمودار: {timeSeriesTotal.toLocaleString('fa-IR')} — جمع گزارش: {cohort.toLocaleString('fa-IR')}
                </Typography>
              </>
            )}
          </Paper>
      </SectionShell>

      <SectionShell loading={provSec.loading && !provinceFiltered} error={provSec.error} minHeight={120}>
          {!provinceFiltered ? (
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
                آمار درخواست مجوز به تفکیک استان
              </Typography>
              <HqAnalyticsBarChartScroller rowCount={provinceBarData.length}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={provinceBarData} margin={HQ_ANALYTICS_BAR_CHART_MARGIN}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      tick={renderBarCategoryTick}
                      height={HQ_ANALYTICS_BAR_X_AXIS_HEIGHT}
                    />
                    <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                    <Legend />
                    <Bar dataKey="n" name="درخواست مجوز" fill={theme.palette.primary.main} radius={[6, 6, 0, 0]}>
                      <LabelList
                        dataKey="n"
                        position="top"
                        formatter={(v: number) => (v > 0 ? v.toLocaleString('fa-IR') : '')}
                        style={{ fontSize: 10, fontWeight: 700 }}
                      />
                    </Bar>
                    <Bar dataKey="issued" name="مجوز صادرشده" fill={theme.palette.success.main} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </HqAnalyticsBarChartScroller>
            </Paper>
          ) : null}
      </SectionShell>

          <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1} sx={{ mb: 1.5 }}>
              <Box>
                <Typography variant="subtitle2" fontWeight={800}>
                  جدول تفصیلی قلمرو (دریل‌داون)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  روی استان کلیک کنید تا مناطق، و روی منطقه برای مدارس باز شود.
                </Typography>
              </Box>
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                <Chip size="small" color="primary" variant="outlined" label={`${detailRows.length.toLocaleString('fa-IR')} ردیف`} sx={{ fontWeight: 800 }} />
                <Tooltip title="خروجی اکسل جدول">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="خروجی اکسل جدول"
                      onClick={() => void downloadDetailTableExcel()}
                      disabled={detailTableExcelExporting || detailRows.length === 0}
                      sx={hqAnalyticsExcelIconButtonSx()}
                    >
                      <ExcelIcon sx={{ fontSize: 22 }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>

            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
              <Chip
                size="small"
                label="کل کشور / استان‌ها"
                color={!territoryScoped ? 'primary' : 'default'}
                variant={!territoryScoped ? 'filled' : 'outlined'}
                onClick={() => {
                  setSelectedProvincePath('');
                  setDrillScope('province');
                  setDrillProvincePath('');
                  setDrillRegionPath('');
                  setDrillSchoolKey('');
                }}
              />
              {layer.allowsRegion && drillProvincePath ? (
                <Chip
                  size="small"
                  label={`استان: ${drillProvinceName}`}
                  color={drillScope === 'region' && !drillSchoolKey ? 'primary' : 'default'}
                  variant={drillScope === 'region' && !drillSchoolKey ? 'filled' : 'outlined'}
                  onClick={() => {
                    setDrillScope('region');
                    setDrillRegionPath('');
                    setDrillSchoolKey('');
                  }}
                />
              ) : null}
              {layer.allowsSchool && drillRegionPath ? (
                <Chip
                  size="small"
                  label={`منطقه: ${drillRegionName}`}
                  color={drillScope === 'school' && !drillSchoolKey ? 'primary' : 'default'}
                  variant={drillScope === 'school' && !drillSchoolKey ? 'filled' : 'outlined'}
                  onClick={() => {
                    setDrillSchoolKey('');
                    setDrillScope('school');
                  }}
                />
              ) : null}
              {drillSchoolKey ? (
                <Chip size="small" color="primary" label={`مدرسه: ${territoryScopeTitle}`} />
              ) : null}
            </Stack>

            <SectionShell loading={provSec.loading || !!drillLoading} error={provSec.error} minHeight={180}>
              {detailRows.length === 0 ? (
                <Alert severity="info" variant="outlined">
                  داده‌ای برای نمایش وجود ندارد.
                </Alert>
              ) : (
                <TableContainer
                  dir="rtl"
                  sx={{
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: alpha(theme.palette.primary.main, 0.14),
                    overflow: 'auto',
                    maxHeight: 560,
                  }}
                >
                  <Table stickyHeader size="small" sx={{ ...hqWorkflowRtlDataTableSx(theme), minWidth: 900 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell align="center" sx={{ width: 64 }}>ردیف</TableCell>
                        <TableCell>عنوان</TableCell>
                        <TableCell align="center">درخواست مجوز</TableCell>
                        <TableCell align="center">مجوز صادرشده</TableCell>
                        <TableCell align="center">درصد صادرشده</TableCell>
                        <TableCell align="center">رد شده</TableCell>
                        <TableCell align="center">در گردش کار</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detailRows.map((r, idx) => (
                        <TableRow
                          key={r.key}
                          hover
                          onClick={r.drillable ? () => onDrillRowClick(r.key) : undefined}
                          sx={r.drillable ? { cursor: 'pointer' } : undefined}
                        >
                          <TableCell align="center" sx={{ color: 'text.secondary', fontWeight: 800 }}>
                            {(idx + 1).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell sx={{ minWidth: 220, maxWidth: 360 }}>
                            <Typography variant="body2" fontWeight={800}>
                              {r.title}
                              {r.drillable ? ' ›' : ''}
                            </Typography>
                            {r.subtitle ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                                {r.subtitle}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 900 }}>
                            {r.permitRequests.toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell align="center" sx={{ color: 'success.dark', fontWeight: 900 }}>
                            {r.issued.toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell align="center">
                            {pct(r.issued, r.permitRequests)}٪
                          </TableCell>
                          <TableCell align="center">{r.rejected.toLocaleString('fa-IR')}</TableCell>
                          <TableCell align="center">{r.inWorkflow.toLocaleString('fa-IR')}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </SectionShell>
          </Paper>

        </Box>
      </>
      <Backdrop
        open={excelExporting}
        sx={{ color: '#fff', zIndex: (t) => t.zIndex.modal + 1 }}
      >
        <Stack alignItems="center" spacing={2} sx={{ px: 2, textAlign: 'center' }}>
          <CircularProgress color="inherit" />
          <Typography variant="body1" fontWeight={700}>
            {excelExportMessage || 'در حال آماده‌سازی اکسل…'}
          </Typography>
        </Stack>
      </Backdrop>
    </Box>
  );
}
