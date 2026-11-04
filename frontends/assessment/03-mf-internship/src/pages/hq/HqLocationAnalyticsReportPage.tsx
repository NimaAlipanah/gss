import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Autocomplete,
  Backdrop,
  Box,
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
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
  fetchHqLocationAnalyticsDetails,
  fetchHqLocationAnalyticsNationwideExport,
  fetchHqLocationAnalyticsProvinceTimeSeries,
  fetchHqLocationAnalyticsTerritoryBreakdown,
  type HqLocationAnalyticsByProvinceRow,
  type HqLocationAnalyticsByRegionRow,
  type HqLocationAnalyticsBySchoolRow,
  type HqLocationAnalyticsReportData,
  type HqLocationAnalyticsTimeBucketRow,
  type HqInternshipAnalyticsBucket,
  type HqInternshipProvinceMapMetricRow,
} from '../../api/hqAnalytics';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { useAnalyticsReportGrant } from './useHqAnalyticsAccess';
import { formatOrganUnitCode, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import { isOrgDescendant } from '../../utils/hqOrgPath';
import {
  formatInternshipAnalyticsTimeBucketLabel,
  sumLocationAnalyticsTimeBuckets,
} from '../../utils/hqInternshipAnalyticsTimeLabels';
import {
  downloadLocationAnalyticsWorkbook,
  downloadLocationDetailWorkbook,
  type LocationDetailExcelRow,
} from '../../utils/hqReportWorkbooks';
import { ACADEMIC_YEAR_OPTIONS, ACTIVITY_FIELD_OPTIONS, ANALYTICS_TIME_BUCKET_OPTIONS, LOCATION_APPROVAL_PATH_OPTIONS, LOCATION_LABELS, PERIOD_LABELS, STUDENT_GENDER_LABELS, STUDENT_GENDER_OPTIONS } from '../../constants';
import { ExcelIcon } from '../../components/icons/ExcelIcon';
import { JalaliDatePicker } from '../../components/JalaliDatePicker';
import { HqAnalyticsDistributionCard, type AnalyticsDistributionSegment } from './HqAnalyticsDistributionCard';
import { HqInternshipIranProvinceMapPanel } from './HqInternshipIranProvinceMapPanel';
import {
  expandHqAnalyticsBarChartsForExport,
  HQ_ANALYTICS_BAR_CHART_MARGIN,
  HQ_ANALYTICS_BAR_X_AXIS_HEIGHT,
  HqAnalyticsBarChartCategoryTick,
  HqAnalyticsBarChartScroller,
  waitForChartLayout,
  type HqAnalyticsBarChartCategoryTickProps,
} from './hqAnalyticsBarChartUi';
import {
  hqAnalyticsExcelIconButtonSx,
  hqAnalyticsOutlinedActionIconButtonSx,
  hqWorkflowCardTopInsetBarSx,
  hqWorkflowRtlDataTableSx,
} from './hqWorkflowUiStyles';
import { formatPersianDateTime } from '../../utils/persianDigits';
import {
  LOCATION_DETAIL_DEFAULT_LIMIT,
  useHqLocationAnalyticsSections,
} from './useHqLocationAnalyticsSections';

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

function detailLimitLabel(limit: number): string {
  return limit === 0 ? 'همه' : String(limit);
}

function pct(part: number, total: number): string {
  if (total <= 0) return '۰';
  return ((100 * part) / total).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

function StatTile({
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

function truncateChartLabel(text: string, max = 22): string {
  const t = String(text ?? '').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function academicYearLabel(value: string): string {
  const v = String(value ?? '').trim();
  if (!v || v === 'نامشخص') return 'نامشخص';
  return ACADEMIC_YEAR_OPTIONS.find((o) => o.value === v)?.label || v;
}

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

function filterLocationByProvince(data: HqLocationAnalyticsReportData, provincePath: string): HqLocationAnalyticsReportData {
  const byProvince = data.byProvince.filter((r) => r.provincePath === provincePath);
  const s = byProvince[0];
  const summary = s
    ? {
        ...data.summary,
        cohortRegistrations: s.registrations,
        approved: s.approved,
        returned: s.returned,
        submittedPending: s.submittedPending,
        managerAssigned: s.managerAssigned,
        studentSelf: s.studentSelf,
        grade11: s.grade11,
        grade12: s.grade12,
      }
    : {
        ...data.summary,
        cohortRegistrations: 0,
        approved: 0,
        returned: 0,
        submittedPending: 0,
        managerAssigned: 0,
        studentSelf: 0,
        grade11: 0,
        grade12: 0,
      };
  return {
    ...data,
    totalsAllInWindow: s?.registrations ?? 0,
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

export function HqLocationAnalyticsReportPage() {
  const theme = useTheme();
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-analytics');
  const territoryScope = territoryAccess.scope;
  const layer = useAnalyticsReportGrant('location');
  const exportRef = useRef<HTMLDivElement>(null);
  const [excelExporting, setExcelExporting] = useState(false);
  const [excelExportMessage, setExcelExportMessage] = useState('');
  const [detailTableExcelExporting, setDetailTableExcelExporting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** پیش‌فرض: کل داده — کاربر در صورت نیاز بازه را محدود می‌کند */
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bucket, setBucket] = useState<HqInternshipAnalyticsBucket>('week');
  const [academicYear, setAcademicYear] = useState('');
  const [locationScope, setLocationScope] = useState('');
  const [orgType, setOrgType] = useState('');
  const [grade, setGrade] = useState('');
  const [assignedChannel, setAssignedChannel] = useState('');
  const [periodType, setPeriodType] = useState('');
  const [studentGender, setStudentGender] = useState('');
  const [majorId, setMajorId] = useState('');
  const [majorCatalog, setMajorCatalog] = useState<Array<{ id: string; title: string }>>([]);
  const [activityField, setActivityField] = useState('');
  const [approvalPath, setApprovalPath] = useState('');
  const [majorsLimit, setMajorsLimit] = useState(LOCATION_DETAIL_DEFAULT_LIMIT);
  const [activityLimit, setActivityLimit] = useState(LOCATION_DETAIL_DEFAULT_LIMIT);
  const [drillScope, setDrillScope] = useState<DrillScope>('province');
  const [drillProvincePath, setDrillProvincePath] = useState('');
  const [drillRegionPath, setDrillRegionPath] = useState('');
  const [selectedProvincePath, setSelectedProvincePath] = useState('');
  const [regionsByProvince, setRegionsByProvince] = useState<Record<string, HqLocationAnalyticsByRegionRow[]>>({});
  const [schoolsByRegion, setSchoolsByRegion] = useState<Record<string, HqLocationAnalyticsBySchoolRow[]>>({});
  const [provinceTimeBuckets, setProvinceTimeBuckets] = useState<HqLocationAnalyticsTimeBucketRow[] | null>(null);
  const [provinceTimeSeriesLoading, setProvinceTimeSeriesLoading] = useState(false);
  const [drillLoading, setDrillLoading] = useState<'region' | 'school' | null>(null);

  const assignedByManager = useMemo(() => {
    if (assignedChannel === 'manager') return true;
    if (assignedChannel === 'student') return false;
    return null;
  }, [assignedChannel]);

  const filterParams = useMemo(
    () => ({
      from: from || undefined,
      to: to || undefined,
      academicYear: academicYear || null,
      locationScope: locationScope || null,
      orgType: orgType || null,
      grade: grade || null,
      assignedByManager,
      periodType: periodType || null,
      studentGender: studentGender || null,
      majorId: majorId || null,
      activityField: activityField || null,
      approvalPath: approvalPath || null,
    }),
    [from, to, academicYear, locationScope, orgType, grade, assignedByManager, periodType, studentGender, majorId, activityField, approvalPath],
  );

  const breakdownKey = useMemo(
    () => JSON.stringify({ ...filterParams, bucket }),
    [filterParams, bucket],
  );

  const {
    summary: summarySec,
    distributions: distSec,
    provinces: provSec,
    timeSeries: timeSec,
    majors: majorsSec,
    activityFields: activitySec,
    anyLoading,
    mergedForExport,
    reloadAll,
  } = useHqLocationAnalyticsSections(filterParams, bucket, majorsLimit, activityLimit);

  const data = mergedForExport;
  /** اکسل کامل وقتی همهٔ سکشن‌های لازم آماده‌اند؛ دکمه حداقل تا summary+provinces (merged) صبر می‌کند */
  const exportReady = Boolean(
    mergedForExport &&
      distSec.data &&
      timeSec.data &&
      majorsSec.data &&
      activitySec.data &&
      !majorsSec.loading &&
      !activitySec.loading,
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
    if (territoryScope.actor === 'province' && territoryScope.provincePath) {
      setSelectedProvincePath(territoryScope.provincePath);
    } else if (territoryScope.actor === 'region' && territoryScope.regionPath && layer.allowsSchool) {
      setSelectedProvincePath(territoryScope.provincePath || '');
      setDrillRegionPath(territoryScope.regionPath);
      setDrillScope('school');
    }
  }, [territoryScope.actor, territoryScope.provincePath, territoryScope.regionPath, layer.allowsSchool]);

  useEffect(() => {
    setRegionsByProvince({});
    setSchoolsByRegion({});
    setProvinceTimeBuckets(null);
    setDrillScope('province');
    setDrillProvincePath('');
    setDrillRegionPath('');
  }, [breakdownKey]);

  useEffect(() => {
    if (!selectedProvincePath) {
      setProvinceTimeBuckets(null);
      setProvinceTimeSeriesLoading(false);
      return;
    }
    let cancelled = false;
    setProvinceTimeSeriesLoading(true);
    void fetchHqLocationAnalyticsProvinceTimeSeries({
      provincePath: selectedProvincePath,
      bucket,
      ...filterParams,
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
  }, [selectedProvincePath, bucket, filterParams]);

  useEffect(() => {
    if (!layer.allowsRegion || !drillProvincePath) return;
    if (regionsByProvince[drillProvincePath]) return;
    let cancelled = false;
    setDrillLoading((cur) => (cur === 'school' ? 'school' : 'region'));
    void fetchHqLocationAnalyticsTerritoryBreakdown({
      level: 'region',
      provincePath: drillProvincePath,
      ...filterParams,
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
  }, [layer.allowsRegion, drillProvincePath, breakdownKey, filterParams, regionsByProvince]);

  useEffect(() => {
    if (!layer.allowsSchool || !drillRegionPath) return;
    if (schoolsByRegion[drillRegionPath]) return;
    let cancelled = false;
    setDrillLoading('school');
    void fetchHqLocationAnalyticsTerritoryBreakdown({
      level: 'school',
      regionPath: drillRegionPath,
      ...filterParams,
    })
      .then((rows) => {
        if (cancelled) return;
        setSchoolsByRegion((prev) => ({ ...prev, [drillRegionPath]: rows }));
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
  }, [layer.allowsSchool, drillRegionPath, breakdownKey, filterParams, schoolsByRegion]);

  const provinceRows: HqLocationAnalyticsByProvinceRow[] = provSec.data?.byProvince ?? [];

  const provinceOptions = useMemo(() => {
    if (!provinceRows.length) return [];
    return provinceRows
      .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
      .map((r) => ({
        path: r.provincePath,
        name: organTerritoryTitle(r.provinceName, 'استان'),
        localId: r.provinceLocalId ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [provinceRows]);

  const provinceFiltered = !!selectedProvincePath;
  const selectedProvinceName = useMemo(() => {
    if (!selectedProvincePath) return '';
    return provinceOptions.find((p) => p.path === selectedProvincePath)?.name ?? 'استان انتخاب‌شده';
  }, [selectedProvincePath, provinceOptions]);

  const viewData = useMemo(() => {
    if (!data) return null;
    if (!provinceFiltered) {
      return {
        ...data,
        timeBuckets: timeSec.data?.timeBuckets ?? data.timeBuckets,
        byMajor: majorsSec.data?.byMajor ?? data.byMajor,
        byActivityField: activitySec.data?.byActivityField ?? data.byActivityField,
        byOrgType: distSec.data?.byOrgType ?? data.byOrgType,
        byAcademicYear: distSec.data?.byAcademicYear ?? data.byAcademicYear,
      };
    }
    const filtered = filterLocationByProvince(data, selectedProvincePath);
    if (provinceTimeBuckets !== null) {
      return { ...filtered, timeBuckets: provinceTimeBuckets };
    }
    return { ...filtered, timeBuckets: [] };
  }, [
    data,
    provinceFiltered,
    selectedProvincePath,
    provinceTimeBuckets,
    timeSec.data,
    majorsSec.data,
    activitySec.data,
    distSec.data,
  ]);

  const summary = summarySec.data?.summary ?? viewData?.summary;
  const participation = summarySec.data?.participation ?? data?.participation;
  const cohort = summary?.cohortRegistrations ?? 0;
  const inReview = (summary?.returned ?? 0) + (summary?.submittedPending ?? 0);
  const totalsAllInWindow = summarySec.data?.totalsAllInWindow ?? viewData?.totalsAllInWindow ?? 0;

  const mapMetrics: HqInternshipProvinceMapMetricRow[] = useMemo(
    () =>
      provinceRows.map((r) => ({
        provincePath: r.provincePath,
        provinceName: r.provinceName,
        provinceLocalId: r.provinceLocalId ?? null,
        permitRequests: r.registrations,
        issued: r.approved,
        rejected: 0,
        inWorkflow: r.inReview,
        managerPending: r.submittedPending,
        grade11: r.grade11,
        grade11Issued: r.grade11Approved,
        grade11Rejected: r.grade11Rejected,
        grade12: r.grade12,
        grade12Issued: r.grade12Approved,
        grade12Rejected: r.grade12Rejected,
      })),
    [provinceRows],
  );

  const academicYearDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    const rows = distSec.data?.byAcademicYear ?? viewData?.byAcademicYear ?? [];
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
      value: r.registrations,
      fill: palette[idx % palette.length],
    }));
  }, [distSec.data, viewData, theme]);

  const orgTypeDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: 'خصوصی', value: summary.orgPrivate, fill: theme.palette.secondary.main },
      { name: 'دولتی', value: summary.orgGovernmental, fill: theme.palette.primary.main },
      ...(summary.orgUnknown > 0
        ? [{ name: 'نامشخص', value: summary.orgUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true }]
        : []),
    ].filter((s) => s.value > 0);
  }, [summary, theme]);

  const workflowStatusDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    const approved = summary.approved;
    const returned = summary.returned;
    const submittedPending = summary.submittedPending;
    const other = Math.max(0, cohort - approved - returned - submittedPending);
    return [
      { name: 'تأیید شده', value: approved, fill: theme.palette.success.main },
      { name: 'بازگشت جهت اصلاح', value: returned, fill: theme.palette.warning.main },
      { name: 'در انتظار بررسی', value: submittedPending, fill: theme.palette.info.main },
      { name: 'سایر مراحل', value: other, fill: alpha(theme.palette.text.primary, 0.2), isUnknown: true },
    ];
  }, [summary, cohort, theme]);

  const gradeDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    const other = (summary.gradeOther ?? 0) + (summary.grade10 ?? 0);
    return [
      { name: 'پایه یازدهم', value: summary.grade11, fill: theme.palette.primary.main },
      { name: 'پایه دوازدهم', value: summary.grade12, fill: theme.palette.secondary.main },
      ...(other > 0 ? [{ name: 'سایر', value: other, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true }] : []),
    ];
  }, [summary, theme]);

  const locationDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: LOCATION_LABELS.inside_school || 'داخل مدرسه', value: summary.locationInside, fill: theme.palette.primary.main },
      { name: LOCATION_LABELS.outside_school || 'خارج مدرسه', value: summary.locationOutside, fill: theme.palette.info.main },
      ...(summary.locationUnknown > 0
        ? [{ name: 'نامشخص', value: summary.locationUnknown, fill: alpha(theme.palette.text.secondary, 0.4), isUnknown: true }]
        : []),
    ];
  }, [summary, theme]);

  const periodDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: PERIOD_LABELS.during_year || 'ضمن سال', value: summary.periodDuringYear, fill: theme.palette.primary.main },
      { name: PERIOD_LABELS.summer || 'تابستان', value: summary.periodSummer, fill: theme.palette.warning.main },
      ...(summary.periodUnknown > 0
        ? [{ name: 'نامشخص', value: summary.periodUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true }]
        : []),
    ].filter((s) => s.value > 0);
  }, [summary, theme]);

  const genderDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: STUDENT_GENDER_LABELS.female || 'دختر', value: summary.genderFemale, fill: theme.palette.secondary.main },
      { name: STUDENT_GENDER_LABELS.male || 'پسر', value: summary.genderMale, fill: theme.palette.primary.main },
      { name: STUDENT_GENDER_LABELS.both || 'مختلط', value: summary.genderBoth, fill: theme.palette.info.dark },
      { name: 'نامشخص', value: summary.genderUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true },
    ].filter((s) => s.value > 0);
  }, [summary, theme]);

  const approvalPathDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: 'تأیید داخل هنرستان', value: summary.approvalInside, fill: theme.palette.primary.main },
      { name: 'تأیید خارج هنرستان', value: summary.approvalOutside, fill: theme.palette.info.main },
      ...(summary.approvalUnknown > 0
        ? [{ name: 'هنوز تعیین نشده', value: summary.approvalUnknown, fill: alpha(theme.palette.text.secondary, 0.45), isUnknown: true }]
        : []),
    ].filter((s) => s.value > 0);
  }, [summary, theme]);

  const channelDonut = useMemo<AnalyticsDistributionSegment[]>(() => {
    if (!summary) return [];
    return [
      { name: 'تعیین توسط مدیر', value: summary.managerAssigned, fill: theme.palette.secondary.main },
      { name: 'ثبت توسط هنرجو', value: summary.studentSelf, fill: theme.palette.primary.main },
    ];
  }, [summary, theme]);

  const orgTypeBar = useMemo(
    () =>
      (distSec.data?.byOrgType ?? viewData?.byOrgType ?? []).map((r) => ({
        name: r.orgTypeTitle,
        registrations: r.registrations,
        approved: r.approved,
      })),
    [distSec.data, viewData],
  );

  const activityFieldBar = useMemo(
    () =>
      (activitySec.data?.byActivityField ?? viewData?.byActivityField ?? []).map((r) => ({
        name: truncateChartLabel(r.activityField, 18),
        fullName: r.activityField,
        registrations: r.registrations,
        approved: r.approved,
      })),
    [activitySec.data, viewData],
  );

  const majorRows = majorsSec.data?.byMajor ?? viewData?.byMajor ?? [];

  const majorBarData = useMemo(
    () =>
      majorRows
        .slice()
        .sort((a, b) => b.registrations - a.registrations)
        .map((m) => ({
          name: truncateChartLabel(m.majorTitle, 26),
          fullName: m.majorTitle,
          registrations: m.registrations,
          approved: m.approved,
        })),
    [majorRows],
  );

  const majorColumnBarData = useMemo(() => majorBarData.slice(0, 16), [majorBarData]);

  const provinceBarData = useMemo(
    () =>
      provinceRows
        .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
        .map((r) => ({
          name: organTerritoryTitle(r.provinceName, r.provincePath),
          n: r.registrations,
          approved: r.approved,
        }))
        .sort((a, b) => b.n - a.n),
    [provinceRows],
  );

  const activeTimeBuckets = provinceFiltered
    ? (provinceTimeBuckets ?? [])
    : (timeSec.data?.timeBuckets ?? viewData?.timeBuckets ?? []);

  const timeSeries = useMemo(
    () =>
      activeTimeBuckets.map((b) => ({
        label: formatInternshipAnalyticsTimeBucketLabel(
          b.start,
          (viewData?.window.bucket ?? timeSec.data?.window.bucket ?? bucket) as HqInternshipAnalyticsBucket,
        ),
        n: b.registrations,
      })),
    [activeTimeBuckets, viewData, timeSec.data, bucket],
  );

  const timeSeriesTotal = sumLocationAnalyticsTimeBuckets(activeTimeBuckets);

  const drillRegions = useMemo(() => {
    if (!drillProvincePath) return [];
    return regionsByProvince[drillProvincePath] ?? [];
  }, [drillProvincePath, regionsByProvince]);

  const drillSchools = useMemo(() => {
    if (!drillRegionPath) return [];
    return schoolsByRegion[drillRegionPath] ?? [];
  }, [drillRegionPath, schoolsByRegion]);

  const drillProvinceName = useMemo(() => {
    if (!drillProvincePath) return '';
    return (
      provinceOptions.find((x) => x.path === drillProvincePath)?.name ??
      organTerritoryTitle(null, drillProvincePath)
    );
  }, [drillProvincePath, provinceOptions]);

  const drillRegionName = useMemo(() => {
    if (!drillRegionPath) return '';
    const row = drillRegions.find((r) => r.regionPath === drillRegionPath);
    return organTerritoryTitle(row?.regionName, drillRegionPath);
  }, [drillRegionPath, drillRegions]);

  const detailRows = useMemo(() => {
    const mapUnitCode = (localId?: string | null) => formatOrganUnitCode(localId) ?? '';
    if (drillScope === 'province') {
      return provinceRows
        .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
        .map((r) => ({
          key: r.provincePath,
          title: organTerritoryTitle(r.provinceName, r.provincePath),
          subtitle: organUnitSubtitle(r.provinceLocalId),
          unitCode: mapUnitCode(r.provinceLocalId),
          registrations: r.registrations,
          approved: r.approved,
          returned: r.returned,
          submittedPending: r.submittedPending,
          inReview: r.inReview,
          drillable: true as const,
        }))
        .sort((a, b) => b.registrations - a.registrations || b.approved - a.approved);
    }
    if (drillScope === 'region') {
      return drillRegions
        .map((r) => ({
          key: r.regionPath,
          title: organTerritoryTitle(r.regionName, r.regionPath),
          subtitle: organUnitSubtitle(r.regionLocalId),
          unitCode: mapUnitCode(r.regionLocalId),
          registrations: r.registrations,
          approved: r.approved,
          returned: r.returned,
          submittedPending: r.submittedPending,
          inReview: r.inReview,
          drillable: true as const,
        }))
        .sort((a, b) => b.registrations - a.registrations || b.approved - a.approved);
    }
    return drillSchools
      .map((r) => ({
        key: r.schoolKey,
        title: organTerritoryTitle(r.schoolName, r.schoolKey),
        subtitle: organUnitSubtitle(r.schoolLocalId),
        unitCode: mapUnitCode(r.schoolLocalId),
        registrations: r.registrations,
        approved: r.approved,
        returned: r.returned,
        submittedPending: r.submittedPending,
        inReview: r.inReview,
        drillable: false as const,
      }))
      .sort((a, b) => b.registrations - a.registrations || b.approved - a.approved);
  }, [drillScope, provinceRows, drillRegions, drillSchools]);

  const openDrillProvince = useCallback((path: string) => {
    if (!layer.allowsRegion) return;
    setDrillProvincePath(path);
    setDrillRegionPath('');
    setDrillScope('region');
  }, [layer.allowsRegion]);

  const openDrillRegion = useCallback((path: string) => {
    if (!layer.allowsSchool) return;
    setDrillRegionPath(path);
    setDrillScope('school');
  }, [layer.allowsSchool]);

  const onDrillRowClick = useCallback(
    (key: string) => {
      if (drillScope === 'province') openDrillProvince(key);
      else if (drillScope === 'region') openDrillRegion(key);
    },
    [drillScope, openDrillProvince, openDrillRegion],
  );

  const renderBarCategoryTick = useCallback(
    (props: HqAnalyticsBarChartCategoryTickProps) => (
      <HqAnalyticsBarChartCategoryTick {...props} fill={theme.palette.text.secondary} />
    ),
    [theme.palette.text.secondary],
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
      const exportFilters = { ...filterParams, bucket };
      const nationwidePromise = layer.allowsSchool
        ? fetchHqLocationAnalyticsNationwideExport({
            ...filterParams,
            provincePath: provinceFiltered ? selectedProvincePath : undefined,
          })
        : Promise.resolve({ byRegion: viewData.byRegion ?? [], bySchool: [] });
      const [nationwide, majorsFull, activityFull] = await Promise.all([
        nationwidePromise,
        fetchHqLocationAnalyticsDetails({ ...exportFilters, kind: 'majors', all: true, limit: null }),
        fetchHqLocationAnalyticsDetails({ ...exportFilters, kind: 'activityFields', all: true, limit: null }),
      ]);
      setExcelExportMessage('در حال ساخت فایل اکسل…');

      await downloadLocationAnalyticsWorkbook({
        viewData: {
          ...viewData,
          byMajor: majorsFull.byMajor,
          byActivityField: activityFull.byActivityField,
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
  }, [viewData, selectedProvinceName, selectedProvincePath, provinceFiltered, filterParams, bucket, layer.allowsSchool]);

  const downloadDetailTableExcel = useCallback(async () => {
    if (detailRows.length === 0) return;
    setDetailTableExcelExporting(true);
    try {
      const rows: LocationDetailExcelRow[] = detailRows.map((r) => ({
        title: r.title,
        unitCode: r.unitCode,
        registrations: r.registrations,
        approved: r.approved,
        returned: r.returned,
        submittedPending: r.submittedPending,
        inReview: r.inReview,
      }));
      await downloadLocationDetailWorkbook(rows, drillScope);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خروجی اکسل جدول انجام نشد');
    } finally {
      setDetailTableExcelExporting(false);
    }
  }, [detailRows, drillScope]);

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
      a.download = `hq-location-analytics-${ymd(new Date())}.png`;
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
    <Box dir="rtl" sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1400, mx: 'auto', bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
      <Backdrop open={excelExporting} sx={{ zIndex: (t) => t.zIndex.drawer + 2, color: '#fff' }}>
        <Stack alignItems="center" gap={1}>
          <CircularProgress color="inherit" size={36} />
          <Typography variant="body2">{excelExportMessage || 'در حال آماده‌سازی اکسل…'}</Typography>
        </Stack>
      </Backdrop>

      {anyLoading ? <LinearProgress sx={{ mb: 2 }} /> : null}
      {err ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr(null)}>
          {err}
        </Alert>
      ) : null}

      <Paper elevation={0} sx={{ p: 2.5, mb: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Stack gap={0.75}>
            <Stack direction="row" gap={1} alignItems="center">
              <PlaceOutlinedIcon color="primary" />
              <Typography variant="h5" fontWeight={900}>
                ثبت محل کارورزی — گزارش تحلیلی
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720, lineHeight: 1.7 }}>
              آمار درخواست‌های ثبت محل هنرجو به تفکیک وضعیت، جنسیت، نوع دوره، رشته، زمینه کاری، مسیر تأیید مدیر و محل اجرا
            </Typography>
          </Stack>
          <Stack direction="row" gap={0.75} alignItems="center">
            <Tooltip title="بروزرسانی">
              <span>
                <IconButton size="small" onClick={() => reloadAll()} disabled={anyLoading} sx={hqAnalyticsOutlinedActionIconButtonSx(theme)}>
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
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
          فیلترهای گزارش
        </Typography>
        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={6} md={3}>
            <JalaliDatePicker label="از تاریخ" value={from} onChange={setFrom} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <JalaliDatePicker label="تا تاریخ" value={to} onChange={setTo} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>تجمیع نمودار روند</InputLabel>
              <Select label="تجمیع نمودار روند" value={bucket} onChange={(e) => setBucket(e.target.value as HqInternshipAnalyticsBucket)}>
                {ANALYTICS_TIME_BUCKET_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>سال تحصیلی</InputLabel>
              <Select label="سال تحصیلی" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                {ACADEMIC_YEAR_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>نوع دوره</InputLabel>
              <Select label="نوع دوره" value={periodType} onChange={(e) => setPeriodType(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="during_year">ضمن سال</MenuItem>
                <MenuItem value="summer">تابستان</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>جنسیت هنرجو</InputLabel>
              <Select label="جنسیت هنرجو" value={studentGender} onChange={(e) => setStudentGender(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                {STUDENT_GENDER_OPTIONS.map((g) => (
                  <MenuItem key={g.value} value={g.value}>
                    {g.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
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
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>زمینه کاری</InputLabel>
              <Select label="زمینه کاری" value={activityField} onChange={(e) => setActivityField(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                {ACTIVITY_FIELD_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>مسیر تأیید مدیر</InputLabel>
              <Select label="مسیر تأیید مدیر" value={approvalPath} onChange={(e) => setApprovalPath(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                {LOCATION_APPROVAL_PATH_OPTIONS.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>محل اجرا (انتخاب هنرجو)</InputLabel>
              <Select label="محل اجرا (انتخاب هنرجو)" value={locationScope} onChange={(e) => setLocationScope(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="inside_school">{LOCATION_LABELS.inside_school}</MenuItem>
                <MenuItem value="outside_school">{LOCATION_LABELS.outside_school}</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>نوع مرکز</InputLabel>
              <Select label="نوع مرکز" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="private">خصوصی</MenuItem>
                <MenuItem value="governmental">دولتی</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>پایه</InputLabel>
              <Select label="پایه" value={grade} onChange={(e) => setGrade(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="10">دهم</MenuItem>
                <MenuItem value="11">یازدهم</MenuItem>
                <MenuItem value="12">دوازدهم</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>کانال ثبت</InputLabel>
              <Select label="کانال ثبت" value={assignedChannel} onChange={(e) => setAssignedChannel(e.target.value)}>
                <MenuItem value="">همه</MenuItem>
                <MenuItem value="manager">تعیین توسط مدیر</MenuItem>
                <MenuItem value="student">ثبت توسط هنرجو</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Autocomplete
              options={provinceOptions}
              getOptionLabel={(o) => o.name}
              value={provinceOptions.find((p) => p.path === selectedProvincePath) ?? null}
              onChange={(_e, v) => setSelectedProvincePath(v?.path ?? '')}
              renderInput={(params) => <TextField {...params} size="small" label="فیلتر استان (نمایش و روند)" />}
            />
          </Grid>
        </Grid>
      </Paper>

      <Box ref={exportRef}>
        <SectionShell loading={summarySec.loading} error={summarySec.error} minHeight={160}>
        {!provinceFiltered ? (
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
            <Box sx={hqWorkflowCardTopInsetBarSx(theme, 2)}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                <GroupsOutlinedIcon sx={{ opacity: 0.9 }} />
                <Typography variant="subtitle2" fontWeight={800}>
                  مشارکت نسبت به انتخاب واحد سیدا
                </Typography>
                <Chip
                  size="small"
                  label="پایه = هنرجویان فعال کلاس‌بندی‌شده"
                  variant="outlined"
                />
              </Stack>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, mb: 0.5 }}>
              تعداد کل مشمولان انتخاب‌واحدشده در قلمرو گزارش، در کنار کسانی که در فرایند ثبت محل شرکت کرده‌اند.
            </Typography>
            <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile
                  title="انتخاب واحد سیدا"
                  value={participation?.sidaBaseStudents ?? 0}
                  subtitle="پایهٔ کل دانش‌آموزان مشمول"
                  accent={theme.palette.grey[800]}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile
                  title="درخواست ثبت محل"
                  value={participation?.locationRequests ?? 0}
                  subtitle={`${(participation?.requestsOfBasePct ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪ از پایهٔ سیدا`}
                  accent={theme.palette.primary.main}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile
                  title="تعیین محل‌شده"
                  value={participation?.locationApproved ?? 0}
                  subtitle={`${(participation?.approvedOfBasePct ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪ از پایهٔ سیدا`}
                  accent={theme.palette.success.main}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile
                  title="هنوز تعیین محل نشده"
                  value={participation?.notYetPlaced ?? 0}
                  subtitle="نسبت به پایهٔ سیدا (تقریبی)"
                  accent={theme.palette.warning.main}
                />
              </Grid>
            </Grid>
          </Paper>
        ) : null}
        <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
          <Box sx={hqWorkflowCardTopInsetBarSx(theme, 2)}>
            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              <BarChartOutlinedIcon sx={{ opacity: 0.9 }} />
              <Typography variant="subtitle2" fontWeight={800}>
                {provinceFiltered ? `شاخص‌های کلیدی — ${selectedProvinceName}` : 'شاخص‌های کلیدی (کلی)'}
              </Typography>
              <Chip size="small" label={`تولید: ${formatPersianDateTime(summarySec.data?.generatedAt ?? viewData?.generatedAt ?? new Date().toISOString())}`} variant="outlined" />
            </Stack>
          </Box>
          <Grid container spacing={1.5} sx={{ mt: 1 }}>
            {!provinceFiltered ? (
              <Grid item xs={12} sm={6} md={4} lg={3}>
                <StatTile title="همه ردیف‌ها در پنجره" value={totalsAllInWindow} subtitle="هر وضعیت" accent={theme.palette.grey[700]} />
              </Grid>
            ) : null}
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="درخواست ثبت محل" value={cohort} subtitle="جمعیت پایهٔ گزارش" accent={theme.palette.primary.main} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="تأیید شده" value={summary?.approved ?? 0} subtitle={`${pct(summary?.approved ?? 0, cohort)}٪`} accent={theme.palette.success.main} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="بازگشت جهت اصلاح" value={summary?.returned ?? 0} subtitle={`${pct(summary?.returned ?? 0, cohort)}٪`} accent={theme.palette.warning.main} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="در انتظار بررسی" value={summary?.submittedPending ?? 0} subtitle={`${pct(summary?.submittedPending ?? 0, cohort)}٪`} accent={theme.palette.info.main} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="در جریان بررسی" value={inReview} subtitle={`${pct(inReview, cohort)}٪`} accent={theme.palette.info.dark} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="تعیین توسط مدیر" value={summary?.managerAssigned ?? 0} subtitle={`${pct(summary?.managerAssigned ?? 0, cohort)}٪`} accent={theme.palette.secondary.main} />
            </Grid>
            <Grid item xs={12} sm={6} md={4} lg={3}>
              <StatTile title="ثبت توسط هنرجو" value={summary?.studentSelf ?? 0} subtitle={`${pct(summary?.studentSelf ?? 0, cohort)}٪`} accent={theme.palette.secondary.dark} />
            </Grid>
          </Grid>
        </Paper>

        </SectionShell>

      <SectionShell loading={summarySec.loading || distSec.loading} error={summarySec.error || distSec.error} minHeight={220}>
      {summary ? (
        <>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1, px: 0.5 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              توزیع جمعیت گزارش
            </Typography>
            <Typography variant="caption" color="text.secondary">
              پایهٔ همهٔ درصدها: درخواست‌های ثبت محل
            </Typography>
          </Stack>

          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 0.75, px: 0.5, fontWeight: 700, letterSpacing: 0.5 }}>
            ویژگی‌های درخواست ثبت محل
          </Typography>
          <Grid container spacing={2} sx={{ mb: 1.5 }}>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="پایه تحصیلی" subtitle="دهم، یازدهم و دوازدهم" data={gradeDonut} />
            </Grid>
            {academicYearDonut.length > 0 ? (
              <Grid item xs={12} md={6} lg={4}>
                <HqAnalyticsDistributionCard title="سال تحصیلی" data={academicYearDonut} />
              </Grid>
            ) : null}
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard
                title="جنسیت هنرجو (ثبت‌کننده)"
                subtitle="فقط جنسیت ثبت‌شده در فرم — بدون استنتاج از نوع مدرسه یا مجوز"
                data={genderDonut}
              />
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="نوع دوره" data={periodDonut} />
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="محل اجرا (انتخاب هنرجو)" data={locationDonut} />
            </Grid>
            {orgTypeDonut.length > 0 ? (
              <Grid item xs={12} md={6} lg={4}>
                <HqAnalyticsDistributionCard title="نوع مرکز" data={orgTypeDonut} />
              </Grid>
            ) : null}
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="کانال ثبت" data={channelDonut} />
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <HqAnalyticsDistributionCard title="مسیر تأیید مدیر" data={approvalPathDonut} />
            </Grid>
          </Grid>

          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75, px: 0.5, fontWeight: 700, letterSpacing: 0.5 }}>
            وضعیت پرونده‌ها در گردش کار
          </Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12}>
              <HqAnalyticsDistributionCard
                title="وضعیت در گردش کار (تقریبی)"
                subtitle="مبنا: جمعیت پایهٔ گزارش (غیرپیش‌نویس). «سایر مراحل» مجموع وضعیت‌های میانی یا نامشخص است."
                data={workflowStatusDonut}
              />
            </Grid>
          </Grid>
        </>
      ) : null}
      </SectionShell>

      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
          <Typography variant="subtitle2" fontWeight={800}>
            جزئیات رشته‌ها و زمینه کاری
          </Typography>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>نمایش رشته</InputLabel>
              <Select label="نمایش رشته" value={majorsLimit} onChange={(e) => setMajorsLimit(Number(e.target.value))}>
                <MenuItem value={10}>۱۰</MenuItem>
                <MenuItem value={20}>۲۰</MenuItem>
                <MenuItem value={50}>۵۰</MenuItem>
                <MenuItem value={0}>همه</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>نمایش زمینه</InputLabel>
              <Select label="نمایش زمینه" value={activityLimit} onChange={(e) => setActivityLimit(Number(e.target.value))}>
                <MenuItem value={10}>۱۰</MenuItem>
                <MenuItem value={20}>۲۰</MenuItem>
                <MenuItem value={50}>۵۰</MenuItem>
                <MenuItem value={0}>همه</MenuItem>
              </Select>
            </FormControl>
            <Chip
              size="small"
              variant="outlined"
              label={
                majorsSec.data
                  ? `رشته: ${(majorsLimit === 0 ? majorsSec.data.totalCount : Math.min(majorsLimit, majorsSec.data.totalCount)).toLocaleString('fa-IR')} از ${majorsSec.data.totalCount.toLocaleString('fa-IR')}`
                  : 'رشته: …'
              }
            />
            <Chip
              size="small"
              variant="outlined"
              label={
                activitySec.data
                  ? `زمینه: ${(activityLimit === 0 ? activitySec.data.totalCount : Math.min(activityLimit, activitySec.data.totalCount)).toLocaleString('fa-IR')} از ${activitySec.data.totalCount.toLocaleString('fa-IR')}`
                  : 'زمینه: …'
              }
            />
          </Stack>
        </Stack>
      </Paper>

      <SectionShell loading={majorsSec.loading} error={majorsSec.error} minHeight={180}>
      {!majorsSec.loading && !majorsSec.error && majorRows.length === 0 ? (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          ردیفی برای رشته‌ها با فیلتر فعلی یافت نشد.
        </Alert>
      ) : null}
      {majorColumnBarData.length > 0 ? (
        <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
            نمودار ستونی — ثبت محل کارورزی به تفکیک رشته (برتر)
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
                <Bar dataKey="registrations" name="ثبت محل کارورزی" fill={theme.palette.primary.main} radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="registrations" position="top" formatter={(v: number) => v.toLocaleString('fa-IR')} style={{ fontSize: 8 }} />
                </Bar>
                <Bar dataKey="approved" name="تأیید شده" fill={theme.palette.success.main} radius={[4, 4, 0, 0]} />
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
                <Bar dataKey="registrations" name="ثبت محل کارورزی" fill={theme.palette.primary.main} radius={[0, 4, 4, 0]} />
                <Bar dataKey="approved" name="تأیید شده" fill={theme.palette.success.main} radius={[0, 4, 4, 0]} />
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
                  <TableCell align="left">تأیید</TableCell>
                  <TableCell align="left">در انتظار</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {majorRows.map((m) => (
                  <TableRow key={m.majorId}>
                    <TableCell>{m.majorTitle}</TableCell>
                    <TableCell align="left">{m.majorId}</TableCell>
                    <TableCell align="left">{m.registrations.toLocaleString('fa-IR')}</TableCell>
                    <TableCell align="left">{m.approved.toLocaleString('fa-IR')}</TableCell>
                    <TableCell align="left">{m.submittedPending.toLocaleString('fa-IR')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ) : null}
      </SectionShell>

      <SectionShell loading={activitySec.loading} error={activitySec.error} minHeight={140}>
      {!activitySec.loading && !activitySec.error && activityFieldBar.length === 0 ? (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          ردیفی برای زمینه کاری با فیلتر فعلی یافت نشد.
        </Alert>
      ) : null}
      {activityFieldBar.length > 0 ? (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
            زمینه کاری مرکز
          </Typography>
          <Box dir="ltr" sx={{ width: '100%', height: Math.min(360, 80 + activityFieldBar.length * 36) }}>
            <ResponsiveContainer>
              <BarChart data={activityFieldBar} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(v: number) => v.toLocaleString('fa-IR')}
                  labelFormatter={(_l, payload) => payload?.[0]?.payload?.fullName ?? _l}
                />
                <Legend />
                <Bar dataKey="registrations" name="درخواست" fill={theme.palette.primary.main} />
                <Bar dataKey="approved" name="تأیید" fill={theme.palette.success.main} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      ) : null}
      </SectionShell>

      <SectionShell loading={distSec.loading} error={distSec.error} minHeight={100}>
      {orgTypeBar.length > 0 ? (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
            نوع مرکز محل کارورزی
          </Typography>
          <Box dir="ltr" sx={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={orgTypeBar}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                <Legend />
                <Bar dataKey="registrations" name="درخواست" fill={theme.palette.primary.main} />
                <Bar dataKey="approved" name="تأیید" fill={theme.palette.success.main} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      ) : null}
      </SectionShell>

      <SectionShell loading={provSec.loading && !provinceFiltered} error={provSec.error} minHeight={160}>
      {!provinceFiltered && mapMetrics.length > 0 ? (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
            نقشهٔ حرارتی استان‌ها (ثبت محل)
          </Typography>
          <HqInternshipIranProvinceMapPanel metrics={mapMetrics} reportKind="location" />
        </Box>
      ) : null}

      </SectionShell>

      <SectionShell loading={!provinceFiltered && timeSec.loading} error={timeSec.error} minHeight={160}>
      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
          روند زمانی درخواست‌ها ({bucket === 'week' ? 'هفتگی' : bucket === 'day' ? 'روزانه' : 'ماهانه'})
          {provinceFiltered ? ` — ${selectedProvinceName}` : ''}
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
                  <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                  <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                  <Legend />
                  <Line type="monotone" dataKey="n" name="درخواست ثبت محل" stroke={theme.palette.primary.main} strokeWidth={2} dot={false} />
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
            آمار ثبت محل به تفکیک استان
          </Typography>
          <HqAnalyticsBarChartScroller rowCount={provinceBarData.length}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={provinceBarData} margin={HQ_ANALYTICS_BAR_CHART_MARGIN}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" interval={0} tick={renderBarCategoryTick} height={HQ_ANALYTICS_BAR_X_AXIS_HEIGHT} />
                <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                <Legend />
                <Bar dataKey="n" name="درخواست ثبت محل" fill={theme.palette.primary.main} radius={[6, 6, 0, 0]}>
                  <LabelList
                    dataKey="n"
                    position="top"
                    formatter={(v: number) => (v > 0 ? v.toLocaleString('fa-IR') : '')}
                    style={{ fontSize: 10, fontWeight: 700 }}
                  />
                </Bar>
                <Bar dataKey="approved" name="تأیید شده" fill={theme.palette.success.main} radius={[6, 6, 0, 0]} />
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
              روی استان کلیک کنید تا مناطق، و روی منطقه برای مدارس باز شود — مشابه گزارش جامع.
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
            color={drillScope === 'province' ? 'primary' : 'default'}
            variant={drillScope === 'province' ? 'filled' : 'outlined'}
            onClick={() => {
              setDrillScope('province');
              setDrillProvincePath('');
              setDrillRegionPath('');
            }}
          />
          {layer.allowsRegion && drillProvincePath ? (
            <Chip
              size="small"
              label={`استان: ${drillProvinceName}`}
              color={drillScope === 'region' ? 'primary' : 'default'}
              variant={drillScope === 'region' ? 'filled' : 'outlined'}
              onClick={() => {
                setDrillScope('region');
                setDrillRegionPath('');
              }}
            />
          ) : null}
          {layer.allowsSchool && drillRegionPath ? (
            <Chip size="small" label={`منطقه: ${drillRegionName}`} color="primary" />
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
              <Table
                stickyHeader
                size="small"
                sx={{
                  ...hqWorkflowRtlDataTableSx(theme),
                  minWidth: 900,
                  '& .MuiTableCell-head': { whiteSpace: 'nowrap' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell align="center" sx={{ width: 64 }}>ردیف</TableCell>
                    <TableCell>عنوان</TableCell>
                    <TableCell align="center">درخواست</TableCell>
                    <TableCell align="center">تأیید</TableCell>
                    <TableCell align="center">درصد تأیید</TableCell>
                    <TableCell align="center">بازگشت</TableCell>
                    <TableCell align="center">در انتظار</TableCell>
                    <TableCell align="center">در جریان</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {detailRows.map((row, idx) => (
                    <TableRow
                      key={row.key}
                      hover
                      onClick={row.drillable ? () => onDrillRowClick(row.key) : undefined}
                      sx={row.drillable ? { cursor: 'pointer' } : undefined}
                    >
                      <TableCell align="center" sx={{ color: 'text.secondary', fontWeight: 800 }}>
                        {(idx + 1).toLocaleString('fa-IR')}
                      </TableCell>
                      <TableCell sx={{ minWidth: 220, maxWidth: 360 }}>
                        <Typography variant="body2" fontWeight={800}>
                          {row.title}
                          {row.drillable ? ' ›' : ''}
                        </Typography>
                        {row.subtitle ? (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                            {row.subtitle}
                          </Typography>
                        ) : null}
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 900 }}>{row.registrations.toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center" sx={{ color: 'success.dark', fontWeight: 900 }}>{row.approved.toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center" sx={{ minWidth: 150 }}>
                        <Stack direction="row" alignItems="center" justifyContent="center" gap={1}>
                          <Box sx={{ width: 72 }}>
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(100, row.registrations > 0 ? (100 * row.approved) / row.registrations : 0)}
                              sx={{
                                height: 7,
                                borderRadius: 999,
                                bgcolor: alpha(theme.palette.success.main, 0.12),
                                '& .MuiLinearProgress-bar': { borderRadius: 999, bgcolor: theme.palette.success.main },
                              }}
                            />
                          </Box>
                          <Typography variant="body2" fontWeight={900} color="success.dark" sx={{ minWidth: 42 }}>
                            {pct(row.approved, row.registrations)}٪
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell align="center">{row.returned.toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{row.submittedPending.toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{row.inReview.toLocaleString('fa-IR')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </SectionShell>
      </Paper>

      </Box>

      {(summarySec.data?.meta?.notesFa ?? viewData?.meta?.notesFa)?.length ? (
        <Stack gap={0.5} sx={{ mt: 2 }}>
          {(summarySec.data?.meta?.notesFa ?? viewData?.meta?.notesFa ?? []).map((note) => (
            <Typography key={note} variant="caption" color="text.secondary">
              {note}
            </Typography>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}
