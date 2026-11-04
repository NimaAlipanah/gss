import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import type { HqInternshipAnalyticsBucket } from '../../api/hqAnalytics';
import {
  fetchHqClassificationDetailsSection,
  fetchHqClassificationNationwideExport,
  fetchHqGradeCertificateNationwideExport,
  fetchHqStaffAssignmentNationwideExport,
  fetchHqProcessProvinceTimeSeries,
  fetchHqProcessTerritoryBreakdown,
  type HqProcessDistributionRow,
  type HqProcessTerritoryBreakdownRow,
  type HqProcessTimeBucketRow,
} from '../../api/hqProcessAnalytics';
import {
  CLASSIFICATION_DETAIL_DEFAULT_LIMIT,
  CLASSIFICATION_DETAIL_LIMIT_OPTIONS,
  useHqClassificationAnalyticsSections,
} from './useHqClassificationAnalyticsSections';
import { useHqStaffAssignmentAnalyticsSections } from './useHqStaffAssignmentAnalyticsSections';
import { useHqGradeCertificateAnalyticsSections } from './useHqGradeCertificateAnalyticsSections';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { analyticsReportKeyFromProcess } from '../../api/hqAnalyticsAccess';
import { useAnalyticsReportGrant } from './useHqAnalyticsAccess';
import { formatOrganUnitCode, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import { formatInternshipAnalyticsTimeBucketLabel } from '../../utils/hqInternshipAnalyticsTimeLabels';
import {
  ACADEMIC_YEAR_OPTIONS,
  ANALYTICS_TIME_BUCKET_OPTIONS,
  LOCATION_LABELS,
  PERIOD_TYPES,
  STUDENT_GENDER_OPTIONS,
} from '../../constants';
import { JalaliDatePicker } from '../../components/JalaliDatePicker';
import { formatPersianDateTime } from '../../utils/persianDigits';
import { downloadProcessAnalyticsWorkbook, downloadProcessDetailWorkbook } from '../../utils/hqReportWorkbooks';
import { ExcelIcon } from '../../components/icons/ExcelIcon';
import { HqAnalyticsDistributionCard } from './HqAnalyticsDistributionCard';
import { HqInternshipIranProvinceMapPanel } from './HqInternshipIranProvinceMapPanel';
import {
  HQ_ANALYTICS_BAR_CHART_MARGIN,
  HQ_ANALYTICS_BAR_X_AXIS_HEIGHT,
  expandHqAnalyticsBarChartsForExport,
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
import type { HqProcessAnalyticsReportConfig, HqProcessRichReportData, HqProcessStatTileDef } from './hqProcessAnalyticsReportConfig';
import {
  collapseTopNWithOther,
  distributionRowsToSegments,
  resolveProcessDistributionLabel,
} from './hqProcessAnalyticsReportConfig';
import { fetchMajorLabels } from '../../api/sidaMajors';
import { majorDistributionLabel } from './hqProcessAnalyticsLabels';

type TerritoryTab = 'province' | 'region' | 'school';

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function StatTile({ title, value, subtitle, accent }: HqProcessStatTileDef) {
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

function pct(part: number, total: number): string {
  if (total <= 0) return '۰';
  return ((100 * part) / total).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

function organUnitSubtitle(localId?: string | null): string | undefined {
  const code = formatOrganUnitCode(localId);
  return code ? `کد واحد: ${code}` : undefined;
}

function scrollToSection(id: string) {
  const el = document.getElementById(`hq-process-section-${id}`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function sumProcessTimeBuckets(buckets: HqProcessTimeBucketRow[] | undefined): number {
  return (buckets ?? []).reduce((s, b) => s + (b.total ?? 0), 0);
}

function statusFunnelEntries(data: HqProcessRichReportData): Array<[string, number]> {
  const funnel = data.statusFunnel as Record<string, number> | undefined;
  if (funnel && Object.keys(funnel).length) {
    return Object.entries(funnel).sort((a, b) => b[1] - a[1]);
  }
  const dist = data.statusDistribution as Array<{ key: string; count: number }> | undefined;
  if (dist?.length) return dist.map((r): [string, number] => [r.key, r.count]);
  const distributions = data.distributions ?? [];
  const statusRows = distributions.filter((d) => d.dimension === 'status');
  if (statusRows.length) return statusRows.map((r): [string, number] => [r.key, r.count]).sort((a, b) => b[1] - a[1]);
  return [];
}

function sampleRows(data: HqProcessRichReportData): Record<string, unknown>[] {
  const recent = data.recentClasses as Record<string, unknown>[] | undefined;
  if (recent?.length) return recent;
  return (data.samples as Record<string, unknown>[] | undefined) ?? [];
}

export function HqProcessRichAnalyticsReport({ config }: { config: HqProcessAnalyticsReportConfig }) {
  const theme = useTheme();
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-analytics');
  const territoryScope = territoryAccess.scope;
  const layer = useAnalyticsReportGrant(analyticsReportKeyFromProcess(config.processKey) ?? 'classification');
  const { Icon } = config;

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<HqProcessRichReportData | null>(null);
  /** پیش‌فرض: کل داده — کاربر در صورت نیاز بازه را محدود می‌کند */
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bucket, setBucket] = useState<HqInternshipAnalyticsBucket>('week');
  const [academicYear, setAcademicYear] = useState('');
  const [locationScope, setLocationScope] = useState('');
  const [periodType, setPeriodType] = useState('');
  const [majorId, setMajorId] = useState('');
  const [grade, setGrade] = useState('');
  const [majorCatalog, setMajorCatalog] = useState<Array<{ id: string; title: string }>>([]);
  /** عنوان واقعی رشته برای ثبت نمره — اگر distributions فقط کد برگرداند از /majors/labels پر می‌شود */
  const [gradeMajorTitlesById, setGradeMajorTitlesById] = useState<Record<string, string>>({});
  const [majorsLimit, setMajorsLimit] = useState(CLASSIFICATION_DETAIL_DEFAULT_LIMIT);
  const [studentGender, setStudentGender] = useState('');
  const [workflowStatus, setWorkflowStatus] = useState('');
  const isClassification = config.processKey === 'classification';
  const isStaffAssignment = config.processKey === 'staff-assignment';
  const isGradeCertificate = config.processKey === 'grade-certificate';
  const isProgressiveReport = isClassification || isStaffAssignment || isGradeCertificate;
  const showMajorsUi = isClassification || isGradeCertificate;
  const [selectedProvincePath, setSelectedProvincePath] = useState('');
  const [territoryTab, setTerritoryTab] = useState<TerritoryTab>('province');
  const [territoryProvincePath, setTerritoryProvincePath] = useState('');
  const [territoryRegionPath, setTerritoryRegionPath] = useState('');
  const [territorySchoolKey, setTerritorySchoolKey] = useState('');
  const [regionsByProvince, setRegionsByProvince] = useState<Record<string, HqProcessTerritoryBreakdownRow[]>>({});
  const [schoolsByRegion, setSchoolsByRegion] = useState<Record<string, HqProcessTerritoryBreakdownRow[]>>({});
  const [provinceTimeBuckets, setProvinceTimeBuckets] = useState<HqProcessTimeBucketRow[] | null>(null);
  const [provinceTimeSeriesLoading, setProvinceTimeSeriesLoading] = useState(false);
  const [territoryBreakdownLoading, setTerritoryBreakdownLoading] = useState<'region' | 'school' | null>(null);
  const [excelExporting, setExcelExporting] = useState(false);
  const [excelExportMessage, setExcelExportMessage] = useState('');
  const [detailTableExcelExporting, setDetailTableExcelExporting] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const scopeProvincePath = territoryProvincePath || selectedProvincePath || '';
  const scopeRegionPath = territoryRegionPath || '';
  const scopeSchoolCode = territorySchoolKey || '';
  const territoryScoped = Boolean(scopeProvincePath || scopeRegionPath || scopeSchoolCode);

  const filterParams = useMemo(
    () => ({
      from: from || undefined,
      to: to || undefined,
      academicYear: academicYear || null,
      locationScope: config.filters.locationScope ? locationScope || null : null,
      periodType: config.filters.periodType ? periodType || null : null,
      majorId: config.filters.majorId ? majorId || null : null,
      grade: config.filters.grade ? grade || null : null,
      studentGender: config.filters.studentGender ? studentGender || null : null,
      workflowStatus: config.filters.workflowStatus ? workflowStatus || null : null,
      provincePath: scopeProvincePath || null,
      regionPath: scopeRegionPath || null,
      schoolCode: scopeSchoolCode || null,
    }),
    [
      from,
      to,
      academicYear,
      locationScope,
      periodType,
      majorId,
      grade,
      studentGender,
      workflowStatus,
      config.filters,
      scopeProvincePath,
      scopeRegionPath,
      scopeSchoolCode,
    ],
  );

  const {
    summary: clsSummary,
    distributions: clsDist,
    majors: clsMajors,
    anyLoading: clsAnyLoading,
    coreError: clsCoreError,
    merged: clsMerged,
    reloadAll: reloadClassificationSections,
  } = useHqClassificationAnalyticsSections(filterParams, bucket, majorsLimit, isClassification);

  const {
    summary: staffSummary,
    distributions: staffDist,
    anyLoading: staffAnyLoading,
    coreError: staffCoreError,
    merged: staffMerged,
    reloadAll: reloadStaffSections,
  } = useHqStaffAssignmentAnalyticsSections(filterParams, bucket, isStaffAssignment);

  const {
    summary: gradeSummary,
    distributions: gradeDist,
    anyLoading: gradeAnyLoading,
    coreError: gradeCoreError,
    merged: gradeMerged,
    reloadAll: reloadGradeSections,
  } = useHqGradeCertificateAnalyticsSections(filterParams, bucket, isGradeCertificate);

  const progressiveAnyLoading = isClassification
    ? clsAnyLoading
    : isStaffAssignment
      ? staffAnyLoading
      : isGradeCertificate
        ? gradeAnyLoading
        : false;

  const breakdownKey = useMemo(() => JSON.stringify({ ...filterParams, bucket, processKey: config.processKey }), [filterParams, bucket, config.processKey]);

  /** فیلترهای غیرقلمرو برای دریل‌داون (مسیر parent جدا ست می‌شود) */
  const baseFilterParams = useMemo(() => {
    const { provincePath: _p, regionPath: _r, schoolCode: _s, ...rest } = filterParams;
    return rest;
  }, [filterParams]);

  const load = useCallback(async () => {
    if (isClassification) {
      reloadClassificationSections();
      setRegionsByProvince({});
      setSchoolsByRegion({});
      return;
    }
    if (isStaffAssignment) {
      reloadStaffSections();
      setRegionsByProvince({});
      setSchoolsByRegion({});
      return;
    }
    if (isGradeCertificate) {
      reloadGradeSections();
      setRegionsByProvince({});
      setSchoolsByRegion({});
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const d = await config.fetchReport({ ...filterParams, bucket });
      setData(d);
      setRegionsByProvince({});
      setSchoolsByRegion({});
    } catch (e) {
      setData(null);
      setErr(e instanceof Error ? e.message : 'خطا در بارگذاری گزارش');
    } finally {
      setLoading(false);
    }
  }, [
    config,
    filterParams,
    bucket,
    isClassification,
    isStaffAssignment,
    isGradeCertificate,
    reloadClassificationSections,
    reloadStaffSections,
    reloadGradeSections,
  ]);

  useEffect(() => {
    if (isProgressiveReport) return;
    void load();
  }, [load, isProgressiveReport]);

  useEffect(() => {
    if (!isClassification) return;
    if (clsMerged) {
      setData(clsMerged as HqProcessRichReportData);
    } else if (!clsAnyLoading) {
      setData(null);
    }
    setLoading(clsSummary.loading && !clsSummary.data);
    setErr(clsCoreError);
  }, [isClassification, clsMerged, clsAnyLoading, clsSummary.loading, clsSummary.data, clsCoreError]);

  useEffect(() => {
    if (!isStaffAssignment) return;
    if (staffMerged) {
      setData(staffMerged as HqProcessRichReportData);
    } else if (!staffAnyLoading) {
      setData(null);
    }
    setLoading(staffSummary.loading && !staffSummary.data);
    setErr(staffCoreError);
  }, [isStaffAssignment, staffMerged, staffAnyLoading, staffSummary.loading, staffSummary.data, staffCoreError]);

  useEffect(() => {
    if (!isGradeCertificate) return;
    if (gradeMerged) {
      setData(gradeMerged as HqProcessRichReportData);
    } else if (!gradeAnyLoading) {
      setData(null);
    }
    setLoading(gradeSummary.loading && !gradeSummary.data);
    setErr(gradeCoreError);
  }, [isGradeCertificate, gradeMerged, gradeAnyLoading, gradeSummary.loading, gradeSummary.data, gradeCoreError]);

  useEffect(() => {
    if (!isClassification || !config.filters.majorId) return;
    let cancelled = false;
    void fetchHqClassificationDetailsSection({ ...filterParams, bucket, kind: 'majors', limit: 0 })
      .then((details) => {
        if (cancelled) return;
        setMajorCatalog(
          (details.distributions ?? [])
            .map((r) => ({
              id: String(r.key || '').trim(),
              title: String(r.label || r.key || '').trim() || String(r.key || ''),
            }))
            .filter((r) => r.id && r.id !== 'UNKNOWN' && r.id !== 'نامشخص')
            .sort((a, b) => a.title.localeCompare(b.title, 'fa')),
        );
      })
      .catch(() => {
        /* catalog اختیاری */
      });
    return () => {
      cancelled = true;
    };
  }, [isClassification, config.filters.majorId, filterParams, bucket]);

  useEffect(() => {
    if (isClassification || !config.filters.majorId || majorId) return;
    const rows = (data?.distributions ?? []).filter((d) => d.dimension === 'major');
    if (!rows.length) return;
    setMajorCatalog(
      rows
        .map((r) => ({
          id: String(r.key || '').trim(),
          title: String(r.label || r.key || '').trim() || String(r.key || ''),
        }))
        .filter((r) => r.id && r.id !== 'UNKNOWN' && r.id !== 'نامشخص')
        .sort((a, b) => a.title.localeCompare(b.title, 'fa')),
    );
  }, [isClassification, data, config.filters.majorId, majorId]);

  useEffect(() => {
    if (territoryScope.actor === 'province' && territoryScope.provincePath) {
      setSelectedProvincePath(territoryScope.provincePath);
    } else if (territoryScope.actor === 'region' && territoryScope.provincePath) {
      setSelectedProvincePath(territoryScope.provincePath);
      if (layer.allowsSchool && territoryScope.regionPath) {
        setTerritoryRegionPath(territoryScope.regionPath);
      }
    }
  }, [territoryScope.actor, territoryScope.provincePath, territoryScope.regionPath, layer.allowsSchool]);

  useEffect(() => {
    setRegionsByProvince({});
    setSchoolsByRegion({});
    setProvinceTimeBuckets(null);
    setTerritorySchoolKey('');
  }, [breakdownKey]);

  useEffect(() => {
    /** با اسکوپ سروری (استان/منطقه/مدرسه) سری زمانی از سکشن اصلی می‌آید */
    if (!selectedProvincePath || territoryScoped) {
      setProvinceTimeBuckets(null);
      setProvinceTimeSeriesLoading(false);
      return;
    }
    let cancelled = false;
    setProvinceTimeSeriesLoading(true);
    void fetchHqProcessProvinceTimeSeries(config.processKey, {
      ...baseFilterParams,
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
  }, [selectedProvincePath, territoryScoped, bucket, baseFilterParams, config.processKey]);

  useEffect(() => {
    if (layer.loading) return;
    if (!layer.allowsRegion && territoryTab === 'region') setTerritoryTab('province');
    if (!layer.allowsSchool && territoryTab === 'school') setTerritoryTab(layer.allowsRegion ? 'region' : 'province');
  }, [layer.loading, layer.allowsRegion, layer.allowsSchool, territoryTab]);

  useEffect(() => {
    if (!layer.allowsRegion || !territoryProvincePath || regionsByProvince[territoryProvincePath]) return;
    let cancelled = false;
    setTerritoryBreakdownLoading((cur) => (cur === 'school' ? 'school' : 'region'));
    void fetchHqProcessTerritoryBreakdown(config.processKey, {
      ...baseFilterParams,
      level: 'region',
      provincePath: territoryProvincePath,
    })
      .then((rows) => {
        if (!cancelled) setRegionsByProvince((prev) => ({ ...prev, [territoryProvincePath]: rows }));
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'خطا در بارگذاری مناطق');
      })
      .finally(() => {
        if (!cancelled) setTerritoryBreakdownLoading((cur) => (cur === 'region' ? null : cur));
      });
    return () => {
      cancelled = true;
    };
  }, [layer.allowsRegion, territoryProvincePath, breakdownKey, baseFilterParams, config.processKey, regionsByProvince]);

  useEffect(() => {
    if (!layer.allowsSchool || !territoryRegionPath || schoolsByRegion[territoryRegionPath]) return;
    let cancelled = false;
    setTerritoryBreakdownLoading('school');
    void fetchHqProcessTerritoryBreakdown(config.processKey, {
      ...baseFilterParams,
      level: 'school',
      regionPath: territoryRegionPath,
    })
      .then((rows) => {
        if (!cancelled) setSchoolsByRegion((prev) => ({ ...prev, [territoryRegionPath]: rows }));
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'خطا در بارگذاری مدارس');
      })
      .finally(() => {
        if (!cancelled) setTerritoryBreakdownLoading((cur) => (cur === 'school' ? null : cur));
      });
    return () => {
      cancelled = true;
    };
  }, [layer.allowsSchool, territoryRegionPath, breakdownKey, baseFilterParams, config.processKey, schoolsByRegion]);

  const provinceOptions = useMemo(() => {
    const mapRows = data?.provinceMap ?? [];
    if (mapRows.length) {
      return mapRows
        .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
        .map((r) => ({
          path: r.provincePath,
          name: organTerritoryTitle(r.provinceName, r.provincePath),
          localId: r.provinceLocalId ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    }
    return (data?.byProvince ?? [])
      .filter((r) => r.provincePath && r.provincePath !== 'نامشخص')
      .map((r) => ({
        path: r.provincePath,
        name: organTerritoryTitle(r.provincePath, 'استان'),
        localId: null as string | null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [data]);

  const provinceNameByPath = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of data?.provinceMap ?? []) {
      if (r.provincePath) m.set(r.provincePath, organTerritoryTitle(r.provinceName, r.provincePath));
    }
    return m;
  }, [data]);

  const provinceFiltered = territoryScoped;
  const selectedProvinceName = useMemo(
    () =>
      provinceOptions.find((p) => p.path === scopeProvincePath)?.name ??
      (scopeProvincePath ? organTerritoryTitle(null, scopeProvincePath) : 'استان انتخاب‌شده'),
    [scopeProvincePath, provinceOptions],
  );

  const territoryScopeTitle = useMemo(() => {
    if (scopeSchoolCode) {
      const school = (territoryRegionPath ? schoolsByRegion[territoryRegionPath] : [])?.find(
        (r) => r.schoolKey === scopeSchoolCode,
      );
      return organTerritoryTitle(school?.schoolName, scopeSchoolCode);
    }
    if (scopeRegionPath) {
      const region = (territoryProvincePath ? regionsByProvince[territoryProvincePath] : [])?.find(
        (r) => r.regionPath === scopeRegionPath,
      );
      return organTerritoryTitle(region?.regionName, scopeRegionPath);
    }
    if (scopeProvincePath) return selectedProvinceName;
    return '';
  }, [
    scopeSchoolCode,
    scopeRegionPath,
    scopeProvincePath,
    selectedProvinceName,
    territoryRegionPath,
    territoryProvincePath,
    schoolsByRegion,
    regionsByProvince,
  ]);

  const viewTimeBuckets = useMemo(() => {
    if (!data) return [];
    /** وقتی اسکوپ سروری است، سری زمانی سکشن همان قلمرو را دارد */
    if (territoryScoped) return data.timeBuckets ?? [];
    if (selectedProvincePath && provinceTimeBuckets !== null) return provinceTimeBuckets;
    if (selectedProvincePath) return [];
    return data.timeBuckets ?? [];
  }, [data, territoryScoped, selectedProvincePath, provinceTimeBuckets]);

  const statTiles = useMemo(() => (data ? config.statTiles(data, theme) : []), [data, config, theme]);

  const gradeMajorRows = useMemo(() => {
    if (!isGradeCertificate || !data?.distributions?.length) {
      return { all: [] as HqProcessDistributionRow[], shown: [] as HqProcessDistributionRow[], totalCount: 0 };
    }
    const all = (data.distributions as HqProcessDistributionRow[])
      .filter((d) => d.dimension === 'major' && d.key && d.key !== 'UNKNOWN' && d.key !== 'نامشخص')
      .map((d) => {
        const title = gradeMajorTitlesById[String(d.key).trim()];
        return title ? { ...d, label: title } : d;
      })
      .slice()
      .sort((a, b) => (b.count || 0) - (a.count || 0));
    const shown = majorsLimit === 0 ? all : all.slice(0, majorsLimit);
    return { all, shown, totalCount: all.length };
  }, [isGradeCertificate, data, majorsLimit, gradeMajorTitlesById]);

  useEffect(() => {
    if (!isGradeCertificate || !data?.distributions?.length) {
      setGradeMajorTitlesById({});
      return undefined;
    }
    const ids = [
      ...new Set(
        data.distributions
          .filter((d) => d.dimension === 'major')
          .map((d) => String(d.key || '').trim())
          .filter((id) => /^\d+$/.test(id)),
      ),
    ];
    if (!ids.length) {
      setGradeMajorTitlesById({});
      return undefined;
    }
    let cancelled = false;
    void fetchMajorLabels(ids)
      .then((labels) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const id of ids) {
          const title = String(labels[id] || '').trim();
          if (title && title !== id && title !== `رشته ${id}`) next[id] = title;
        }
        setGradeMajorTitlesById(next);
      })
      .catch(() => {
        if (!cancelled) setGradeMajorTitlesById({});
      });
    return () => {
      cancelled = true;
    };
  }, [isGradeCertificate, data]);

  const distributionCards = useMemo(() => {
    if (!data?.distributions?.length) return [];
    const seen = new Set<string>();
    const otherFill = alpha(theme.palette.text.secondary, 0.45);
    const distributionsForCards =
      isGradeCertificate && Object.keys(gradeMajorTitlesById).length
        ? data.distributions.map((d) => {
            if (d.dimension !== 'major') return d;
            const title = gradeMajorTitlesById[String(d.key).trim()];
            return title ? { ...d, label: title } : d;
          })
        : data.distributions;
    return config.distributionGroups
      .flatMap((group) => group.dimensions)
      .filter((dimension) => {
        if (seen.has(dimension)) return false;
        seen.add(dimension);
        return true;
      })
      .map((dimension) => {
        const meta = config.distributionTitles[dimension] ?? { title: dimension, valueUnit: 'مورد' };
        const labelFn = resolveProcessDistributionLabel(dimension, config.statusLabel);
        let segments = distributionRowsToSegments(distributionsForCards, dimension, theme, labelFn);
        if ((isClassification || isGradeCertificate) && dimension === 'major') {
          const topN = majorsLimit === 0 ? 12 : Math.min(majorsLimit, 12);
          segments = collapseTopNWithOther(segments, Math.max(3, Math.min(topN, 8)), 'سایر', otherFill);
        }
        return { dimension, ...meta, segments };
      })
      .filter((card) => card.segments.some((s) => s.value > 0));
  }, [data, config, theme, isClassification, isGradeCertificate, majorsLimit, gradeMajorTitlesById]);

  const workflowAggregateSegments = useMemo(() => {
    if (!data || !config.workflowAggregateSegments) return [];
    const funnel = data.statusFunnel as Record<string, number> | undefined;
    if (!funnel || !Object.keys(funnel).length) return [];
    const palette = [
      theme.palette.success.main,
      theme.palette.warning.main,
      theme.palette.error.main,
      theme.palette.info.main,
      theme.palette.secondary.main,
    ];
    return config.workflowAggregateSegments(funnel).map((s, idx) => ({
      name: s.name,
      value: s.value,
      fill: palette[idx % palette.length],
    }));
  }, [data, config, theme]);

  const funnelEntries = useMemo(() => (data ? statusFunnelEntries(data) : []), [data]);
  const funnelBar = useMemo(
    () =>
      funnelEntries.map(([key, count]) => {
        const full = config.statusLabel(key);
        return {
          name: full.length > 14 ? `${full.slice(0, 13)}…` : full,
          fullName: full,
          count,
        };
      }),
    [funnelEntries, config],
  );

  const timeSeries = useMemo(
    () =>
      viewTimeBuckets.map((b) => ({
        label: formatInternshipAnalyticsTimeBucketLabel(b.start, (data?.window?.bucket as HqInternshipAnalyticsBucket) ?? bucket),
        n: b.total,
      })),
    [viewTimeBuckets, data, bucket],
  );
  const timeSeriesTotal = sumProcessTimeBuckets(viewTimeBuckets);
  const cohortTotal = statTiles[0]?.value ?? 0;

  const regionsInSelectedProvince = useMemo(
    () => (territoryProvincePath ? regionsByProvince[territoryProvincePath] ?? [] : []),
    [territoryProvincePath, regionsByProvince],
  );
  const schoolsInSelectedRegion = useMemo(
    () => (territoryRegionPath ? schoolsByRegion[territoryRegionPath] ?? [] : []),
    [territoryRegionPath, schoolsByRegion],
  );

  const regionOptionsForTerritoryTab = useMemo(
    () =>
      regionsInSelectedProvince.map((r) => ({
        path: r.regionPath ?? '',
        name: organTerritoryTitle(r.regionName ?? r.regionPath ?? 'منطقه', 'منطقه'),
        localId: r.regionLocalId ?? null,
      })),
    [regionsInSelectedProvince],
  );

  const territoryBarRows = useMemo(() => {
    if (!data) return [];
    const mapRow = (key: string, title: string, row: { total: number; primary: number }) => ({
      key,
      name: title,
      total: row.total,
      primary: row.primary,
    });
    if (territoryTab === 'province') {
      return (data.byProvince ?? []).map((r) =>
        mapRow(
          r.provincePath,
          provinceNameByPath.get(r.provincePath) ?? organTerritoryTitle(r.provincePath, r.provincePath),
          r,
        ),
      );
    }
    if (territoryTab === 'region') {
      if (!territoryProvincePath) return [];
      return regionsInSelectedProvince.map((r) =>
        mapRow(r.regionPath ?? '', organTerritoryTitle(r.regionName ?? r.regionPath ?? 'منطقه', r.regionPath ?? ''), r),
      );
    }
    if (!territoryRegionPath) return [];
    return schoolsInSelectedRegion.map((r) =>
      mapRow(r.schoolKey ?? '', organTerritoryTitle(r.schoolName ?? r.schoolKey ?? 'مدرسه', r.schoolKey ?? ''), r),
    );
  }, [data, territoryTab, territoryProvincePath, regionsInSelectedProvince, territoryRegionPath, schoolsInSelectedRegion, provinceNameByPath]);

  const detailRows = useMemo(() => {
    const mapDetail = (
      key: string,
      title: string,
      subtitle: string | undefined,
      row: HqProcessTerritoryBreakdownRow | (typeof data extends null ? never : NonNullable<typeof data>['byProvince'][number]),
    ) => ({
      key,
      title,
      subtitle,
      total: row.total,
      primary: row.primary,
      secondary: row.secondary,
      tertiary: row.tertiary ?? 0,
      quaternary: row.quaternary,
    });

    if (territoryTab === 'province') {
      return (data?.byProvince ?? [])
        .map((r) =>
          mapDetail(
            r.provincePath,
            provinceNameByPath.get(r.provincePath) ?? organTerritoryTitle(r.provincePath, r.provincePath),
            undefined,
            r,
          ),
        )
        .sort((a, b) => b.total - a.total);
    }
    if (territoryTab === 'region') {
      return regionsInSelectedProvince
        .map((r) =>
          mapDetail(
            r.regionPath ?? '',
            organTerritoryTitle(r.regionName ?? r.regionPath ?? 'منطقه', r.regionPath ?? ''),
            organUnitSubtitle(r.regionLocalId),
            r,
          ),
        )
        .sort((a, b) => b.total - a.total);
    }
    return schoolsInSelectedRegion
      .map((r) =>
        mapDetail(
          r.schoolKey ?? '',
          organTerritoryTitle(r.schoolName ?? r.schoolKey ?? 'مدرسه', r.schoolKey ?? ''),
          organUnitSubtitle(r.schoolLocalId),
          r,
        ),
      )
      .sort((a, b) => b.total - a.total);
  }, [data, territoryTab, regionsInSelectedProvince, schoolsInSelectedRegion, provinceNameByPath]);

  const guideNotes = useMemo(() => {
    const metaNotes = (data?.meta as { notesFa?: string[] } | undefined)?.notesFa ?? [];
    const seen = new Set<string>();
    const notes: string[] = [];
    for (const raw of [...(config.guideNotesFa ?? []), ...metaNotes]) {
      const note = String(raw ?? '').trim();
      if (!note || seen.has(note)) continue;
      seen.add(note);
      notes.push(note);
    }
    return notes;
  }, [data, config.guideNotesFa]);

  const samples = useMemo(() => (data ? sampleRows(data) : []), [data]);

  const renderBarCategoryTick = useCallback(
    (props: HqAnalyticsBarChartCategoryTickProps) => (
      <HqAnalyticsBarChartCategoryTick {...props} fill={theme.palette.text.secondary} />
    ),
    [theme.palette.text.secondary],
  );

  const sections = Array.isArray(data?.sections) && data.sections.length
    ? (data.sections as Array<{ id: string; titleFa: string }>)
    : config.sections;

  const downloadExcel = useCallback(async () => {
    if (!data) return;
    setExcelExporting(true);
    setExcelExportMessage(
      isProgressiveReport && !(data.byRegion?.length)
        ? 'در حال دریافت آمار منطقه و مدرسه برای اکسل…'
        : 'در حال ساخت فایل اکسل…',
    );
    setErr(null);
    try {
      let exportData = { ...data, timeBuckets: viewTimeBuckets };
      if (isProgressiveReport && layer.allowsSchool && !(exportData.byRegion?.length && exportData.bySchool?.length)) {
        const nationwide = isClassification
          ? await fetchHqClassificationNationwideExport({ ...filterParams, bucket })
          : isGradeCertificate
            ? await fetchHqGradeCertificateNationwideExport({ ...filterParams, bucket })
            : await fetchHqStaffAssignmentNationwideExport({ ...filterParams, bucket });
        exportData = {
          ...exportData,
          byRegion: nationwide.byRegion ?? [],
          bySchool: nationwide.bySchool ?? [],
        };
        setExcelExportMessage('در حال ساخت فایل اکسل…');
      }
      await downloadProcessAnalyticsWorkbook({
        title: config.title,
        fileBase: `hq-${config.processKey}-analytics`,
        data: exportData,
        labels: config.territoryLabels,
        provinceNameByPath,
        provinceFilterLabel: territoryScopeTitle || selectedProvinceName || 'کل کشور',
        statTiles,
        timeSeriesLabel: config.timeSeriesLabel,
        bucket: (data.window?.bucket as HqInternshipAnalyticsBucket) ?? bucket,
        distributionTitles: config.distributionTitles,
        statusLabel: config.statusLabel,
        guideNotes: config.guideNotesFa,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خروجی اکسل انجام نشد');
    } finally {
      setExcelExporting(false);
      setExcelExportMessage('');
    }
  }, [
    data,
    config,
    selectedProvinceName,
    territoryScopeTitle,
    statTiles,
    provinceNameByPath,
    viewTimeBuckets,
    bucket,
    isClassification,
    isGradeCertificate,
    isProgressiveReport,
    filterParams,
    layer.allowsSchool,
  ]);

  const downloadDetailTableExcel = useCallback(async () => {
    if (!data || detailRows.length === 0) return;
    setDetailTableExcelExporting(true);
    try {
      const rows = detailRows.map((r) => ({
        title: r.title,
        unitCode: r.subtitle?.replace(/^کد واحد:\s*/, '') ?? '',
        total: r.total,
        primary: r.primary,
        secondary: r.secondary,
        tertiary: r.tertiary,
        quaternary: r.quaternary,
      }));
      await downloadProcessDetailWorkbook(rows, territoryTab, config.territoryLabels, `hq-${config.processKey}-analytics`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خروجی اکسل جدول انجام نشد');
    } finally {
      setDetailTableExcelExporting(false);
    }
  }, [data, detailRows, territoryTab, config]);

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
      a.download = `hq-${config.processKey}-analytics-${ymd(new Date())}.png`;
      a.click();
    } catch {
      setErr('ذخیرهٔ تصویر انجام نشد؛ مرورگر یا محدودیت CORS را بررسی کنید.');
    } finally {
      restoreCharts();
    }
  }, [theme.palette.background.default, config.processKey]);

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

      {loading ? <LinearProgress sx={{ mb: 2 }} /> : null}
      {err ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr(null)}>
          {err}
        </Alert>
      ) : null}

      <Paper elevation={0} sx={{ p: 2.5, mb: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Stack gap={0.75}>
            <Stack direction="row" gap={1} alignItems="center">
              <Icon color="primary" />
              <Typography variant="h5" fontWeight={900}>
                {config.title}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720, lineHeight: 1.7 }}>
              {config.subtitle}
            </Typography>
          </Stack>
          <Stack direction="row" gap={0.75} alignItems="center">
            <Tooltip title="بروزرسانی">
              <span>
                <IconButton size="small" onClick={() => void load()} disabled={loading} sx={hqAnalyticsOutlinedActionIconButtonSx(theme)}>
                  <RefreshOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={data ? 'خروجی اکسل کامل با نمودار، عدد و شیت راست‌به‌چپ' : 'ابتدا گزارش را بارگذاری کنید'}>
              <span>
                <IconButton
                  size="small"
                  onClick={() => void downloadExcel()}
                  disabled={!data || excelExporting}
                  sx={hqAnalyticsExcelIconButtonSx()}
                >
                  <ExcelIcon sx={{ fontSize: 22 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={data ? 'ذخیره تصویر گزارش' : 'ابتدا گزارش را بارگذاری کنید'}>
              <span>
                <IconButton size="small" onClick={() => void downloadImage()} disabled={!data} sx={hqAnalyticsOutlinedActionIconButtonSx(theme)}>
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
          {config.filters.locationScope ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>محل اجرا</InputLabel>
                <Select label="محل اجرا" value={locationScope} onChange={(e) => setLocationScope(e.target.value)}>
                  <MenuItem value="">همه</MenuItem>
                  <MenuItem value="inside_school">{LOCATION_LABELS.inside_school}</MenuItem>
                  <MenuItem value="outside_school">{LOCATION_LABELS.outside_school}</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          {config.filters.periodType ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>نوع دوره</InputLabel>
                <Select label="نوع دوره" value={periodType} onChange={(e) => setPeriodType(e.target.value)}>
                  <MenuItem value="">همه</MenuItem>
                  {PERIOD_TYPES.map((o) => (
                    <MenuItem key={o.value} value={o.value}>
                      {o.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          {config.filters.majorId ? (
            <Grid item xs={12} sm={6} md={4}>
              <Autocomplete
                fullWidth
                size="small"
                options={majorCatalog}
                getOptionLabel={(o) => (o.title === o.id ? o.title : `${o.title} (${o.id})`)}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                value={majorCatalog.find((m) => m.id === majorId) ?? null}
                onChange={(_e, v) => setMajorId(v?.id || '')}
                renderInput={(params) => <TextField {...params} label="رشته (سیدا)" placeholder="همه رشته‌ها" />}
              />
            </Grid>
          ) : null}
          {config.filters.grade ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>پایه تحصیلی</InputLabel>
                <Select label="پایه تحصیلی" value={grade} onChange={(e) => setGrade(e.target.value)}>
                  <MenuItem value="">همه</MenuItem>
                  <MenuItem value="10">دهم</MenuItem>
                  <MenuItem value="11">یازدهم</MenuItem>
                  <MenuItem value="12">دوازدهم</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          {showMajorsUi ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>نمایش رشته در نمودار</InputLabel>
                <Select
                  label="نمایش رشته در نمودار"
                  value={majorsLimit}
                  onChange={(e) => setMajorsLimit(Number(e.target.value))}
                >
                  {CLASSIFICATION_DETAIL_LIMIT_OPTIONS.map((n) => (
                    <MenuItem key={n} value={n}>
                      {n === 0 ? 'همه' : `${n.toLocaleString('fa-IR')} مورد برتر`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          {config.filters.studentGender ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>نوع مدرسه</InputLabel>
                <Select label="نوع مدرسه" value={studentGender} onChange={(e) => setStudentGender(e.target.value)}>
                  <MenuItem value="">همه</MenuItem>
                  {STUDENT_GENDER_OPTIONS.map((o) => (
                    <MenuItem key={o.value} value={o.value}>
                      {o.value === 'male' ? 'پسرانه' : o.value === 'female' ? 'دخترانه' : o.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          {config.filters.workflowStatus ? (
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>وضعیت گردش‌کار</InputLabel>
                <Select label="وضعیت گردش‌کار" value={workflowStatus} onChange={(e) => setWorkflowStatus(e.target.value)}>
                  <MenuItem value="">همه</MenuItem>
                  {(config.filters.workflowStatusOptions ?? []).map((o) => (
                    <MenuItem key={o.value} value={o.value}>
                      {o.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          ) : null}
          <Grid item xs={12} sm={6} md={3}>
            <Autocomplete
              options={provinceOptions}
              getOptionLabel={(o) => o.name}
              value={provinceOptions.find((p) => p.path === selectedProvincePath) ?? null}
              onChange={(_e, v) => {
                const path = v?.path ?? '';
                setSelectedProvincePath(path);
                if (path && layer.allowsRegion) {
                  setTerritoryProvincePath(path);
                  setTerritoryRegionPath('');
                  setTerritorySchoolKey('');
                  setTerritoryTab('region');
                } else {
                  setTerritoryProvincePath('');
                  setTerritoryRegionPath('');
                  setTerritorySchoolKey('');
                  setTerritoryTab('province');
                }
              }}
              renderInput={(params) => <TextField {...params} size="small" label="فیلتر استان (نمایش و روند)" />}
            />
          </Grid>
        </Grid>
      </Paper>

      {data ? (
        <>
          <Box ref={exportRef}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
              فهرست بخش‌های گزارش
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              {sections.map((s) => (
                <Chip
                  key={s.id}
                  size="small"
                  variant="outlined"
                  clickable
                  label={s.titleFa}
                  onClick={() => scrollToSection(s.id)}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Stack>
          </Paper>

          <Paper
            id="hq-process-section-overview"
            elevation={0}
            sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2, scrollMarginTop: 16 }}
          >
            <Box sx={hqWorkflowCardTopInsetBarSx(theme, 2)}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                <BarChartOutlinedIcon sx={{ opacity: 0.9 }} />
                <Typography variant="subtitle2" fontWeight={800}>
                  {provinceFiltered ? `شاخص‌های کلیدی — ${territoryScopeTitle}` : 'شاخص‌های کلیدی (کلی)'}
                </Typography>
                <Chip size="small" label={`تولید: ${formatPersianDateTime(data.generatedAt)}`} variant="outlined" />
              </Stack>
            </Box>
            <Grid container spacing={1.5} sx={{ mt: 1 }}>
              {statTiles.map((tile) => (
                <Grid item xs={12} sm={6} md={4} lg={3} key={tile.title}>
                  <StatTile {...tile} />
                </Grid>
              ))}
            </Grid>
          </Paper>

          {progressiveAnyLoading ? (
            <LinearProgress sx={{ mb: 1.5, borderRadius: 1 }} />
          ) : null}

          {distributionCards.length > 0 || workflowAggregateSegments.length > 0 || (isClassification && (clsDist.loading || clsMajors.loading)) || (isStaffAssignment && staffDist.loading) || (isGradeCertificate && gradeDist.loading) ? (
            <Box id="hq-process-section-distributions" sx={{ mb: 2, scrollMarginTop: 16 }}>
              <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1, px: 0.5 }} flexWrap="wrap">
                <Typography variant="subtitle2" fontWeight={800}>
                  توزیع جمعیت گزارش
                </Typography>
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                  {isClassification && clsMajors.data ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`رشته: ${(majorsLimit === 0 ? clsMajors.data.totalCount : Math.min(majorsLimit, clsMajors.data.totalCount)).toLocaleString('fa-IR')} از ${clsMajors.data.totalCount.toLocaleString('fa-IR')}`}
                    />
                  ) : null}
                  {isGradeCertificate && gradeMajorRows.totalCount > 0 ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`رشته: ${(majorsLimit === 0 ? gradeMajorRows.totalCount : Math.min(majorsLimit, gradeMajorRows.totalCount)).toLocaleString('fa-IR')} از ${gradeMajorRows.totalCount.toLocaleString('fa-IR')}`}
                    />
                  ) : null}
                  <Typography variant="caption" color="text.secondary">
                    پایهٔ همهٔ درصدها: {config.cohortLabelFa}
                  </Typography>
                </Stack>
              </Stack>
              {(isClassification && (clsDist.loading || clsMajors.loading) && distributionCards.length === 0) ||
              (isStaffAssignment && staffDist.loading && distributionCards.length === 0) ||
              (isGradeCertificate && gradeDist.loading && distributionCards.length === 0) ? (
                <Box sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
                  <CircularProgress size={28} />
                </Box>
              ) : null}
              <Grid container spacing={2}>
                {distributionCards.map((card) => (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={card.dimension}>
                    <HqAnalyticsDistributionCard
                      title={card.title}
                      subtitle={
                        card.dimension === 'major' && showMajorsUi
                          ? 'رشته‌های پرتکرار؛ باقی در «سایر»'
                          : card.subtitle
                      }
                      data={card.segments}
                      valueUnit={card.valueUnit}
                    />
                  </Grid>
                ))}
                {workflowAggregateSegments.length > 0 ? (
                  <Grid item xs={12} sm={6} md={4} lg={3}>
                    <HqAnalyticsDistributionCard
                      title={config.workflowDistributionTitle ?? 'وضعیت در گردش‌کار (تقریبی)'}
                      subtitle={config.workflowDistributionSubtitle}
                      data={workflowAggregateSegments}
                      valueUnit={config.cohortLabelFa}
                    />
                  </Grid>
                ) : null}
              </Grid>
            </Box>
          ) : null}

          {showMajorsUi ? (
            <Paper id="hq-process-section-majorsTable" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                gap={1}
                sx={{ mb: 1.5 }}
              >
                <Box>
                  <Typography variant="subtitle2" fontWeight={800}>
                    جدول رشته‌ها
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.7 }}>
                    {isGradeCertificate
                      ? 'درصد نسبت به کل پروفایل‌های ثبت نمرهٔ فیلترشده.'
                      : 'محدودیت نمایش مثل گزارش مجوز؛ درصد نسبت به کل کلاس‌های فیلترشده.'}
                  </Typography>
                </Box>
                <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                  <FormControl size="small" sx={{ minWidth: 140 }}>
                    <InputLabel>نمایش رشته</InputLabel>
                    <Select
                      label="نمایش رشته"
                      value={majorsLimit}
                      onChange={(e) => setMajorsLimit(Number(e.target.value))}
                    >
                      {CLASSIFICATION_DETAIL_LIMIT_OPTIONS.map((n) => (
                        <MenuItem key={n} value={n}>
                          {n === 0 ? 'همه' : `${n.toLocaleString('fa-IR')} مورد برتر`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  {isClassification && clsMajors.data ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${(majorsLimit === 0 ? clsMajors.data.totalCount : Math.min(majorsLimit, clsMajors.data.totalCount)).toLocaleString('fa-IR')} از ${clsMajors.data.totalCount.toLocaleString('fa-IR')}`}
                    />
                  ) : null}
                  {isGradeCertificate && gradeMajorRows.totalCount > 0 ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${(majorsLimit === 0 ? gradeMajorRows.totalCount : Math.min(majorsLimit, gradeMajorRows.totalCount)).toLocaleString('fa-IR')} از ${gradeMajorRows.totalCount.toLocaleString('fa-IR')}`}
                    />
                  ) : null}
                </Stack>
              </Stack>
              {isClassification && clsMajors.loading ? (
                <Box sx={{ py: 3, display: 'flex', justifyContent: 'center' }}>
                  <CircularProgress size={28} />
                </Box>
              ) : isClassification && clsMajors.error ? (
                <Alert severity="error" variant="outlined">
                  {clsMajors.error}
                </Alert>
              ) : isClassification && !(clsMajors.data?.distributions?.length) ? (
                <Alert severity="info" variant="outlined">
                  رشته‌ای برای نمایش نیست.
                </Alert>
              ) : isGradeCertificate && gradeDist.loading && !gradeMajorRows.shown.length ? (
                <Box sx={{ py: 3, display: 'flex', justifyContent: 'center' }}>
                  <CircularProgress size={28} />
                </Box>
              ) : isGradeCertificate && !gradeMajorRows.shown.length ? (
                <Alert severity="info" variant="outlined">
                  رشته‌ای برای نمایش نیست.
                </Alert>
              ) : (
                <TableContainer
                  dir="rtl"
                  sx={{
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: alpha(theme.palette.primary.main, 0.14),
                    maxHeight: 420,
                    overflow: 'auto',
                  }}
                >
                  <Table stickyHeader size="small" sx={{ ...hqWorkflowRtlDataTableSx(theme), minWidth: 520 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell align="center" sx={{ width: 64 }}>
                          ردیف
                        </TableCell>
                        <TableCell>رشته</TableCell>
                        <TableCell align="center">{isGradeCertificate ? 'تعداد پروفایل' : 'تعداد کلاس'}</TableCell>
                        <TableCell align="center">درصد از کل</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(isClassification ? clsMajors.data!.distributions : gradeMajorRows.shown).map((row, idx) => {
                        const cohort = isGradeCertificate
                          ? Number((data.overview as { totalProfiles?: number } | undefined)?.totalProfiles) ||
                            Number((data.overview as { total?: number } | undefined)?.total) ||
                            0
                          : Number((data.overview as { total?: number } | undefined)?.total) || 0;
                        return (
                          <TableRow key={row.key} hover>
                            <TableCell align="center" sx={{ color: 'text.secondary', fontWeight: 800 }}>
                              {(idx + 1).toLocaleString('fa-IR')}
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={800}>
                                {majorDistributionLabel(row.key, row.label)}
                              </Typography>
                              {/^\d+$/.test(String(row.key || '').trim()) ? (
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  کد: {row.key}
                                </Typography>
                              ) : null}
                            </TableCell>
                            <TableCell align="center" sx={{ fontWeight: 900 }}>
                              {row.count.toLocaleString('fa-IR')}
                            </TableCell>
                            <TableCell align="center">{pct(row.count, cohort)}٪</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Paper>
          ) : null}

          {funnelBar.length > 0 ? (
            <Paper id="hq-process-section-statusFunnel" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                جزئیات وضعیت گردش‌کار
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
                نمایش مرحله‌به‌مرحلهٔ وضعیت هر {config.cohortLabelFa.replace(/^کل /, '')}.
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1.5 }}>
                {funnelEntries.map(([st, n]) => (
                  <Chip key={st} size="small" variant="outlined" label={`${config.statusLabel(st)}: ${n.toLocaleString('fa-IR')}`} />
                ))}
              </Stack>
              <Box dir="ltr" sx={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={funnelBar}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={70} />
                    <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <RechartsTooltip
                      formatter={(v: number) => v.toLocaleString('fa-IR')}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                    />
                    <Legend />
                    <Bar dataKey="count" name={config.timeSeriesLabel} fill={theme.palette.primary.main} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          ) : null}

          {!provinceFiltered && (data.provinceMap?.length ?? 0) > 0 ? (
            <Box id="hq-process-section-map" sx={{ mb: 2, scrollMarginTop: 16 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
                نقشهٔ حرارتی استان‌ها
              </Typography>
              <HqInternshipIranProvinceMapPanel metrics={data.provinceMap} reportKind={config.mapReportKind} />
            </Box>
          ) : null}

          <Paper id="hq-process-section-timeSeries" elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2, scrollMarginTop: 16 }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
              روند زمانی ({bucket === 'week' ? 'هفتگی' : bucket === 'day' ? 'روزانه' : 'ماهانه'})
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
                      <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                      <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                      <Legend />
                      <Line type="monotone" dataKey="n" name={config.timeSeriesLabel} stroke={theme.palette.primary.main} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  جمع نقاط نمودار: {timeSeriesTotal.toLocaleString('fa-IR')} — جمع گزارش: {cohortTotal.toLocaleString('fa-IR')}
                </Typography>
              </>
            )}
          </Paper>

          <Paper id="hq-process-section-territory" elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 2, scrollMarginTop: 16 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1} sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                آمار به تفکیک استان، منطقه و مدرسه
              </Typography>
              <Stack direction="row" alignItems="center" gap={0.75}>
                <Tooltip title="خروجی اکسل جدول">
                  <span>
                    <IconButton
                      size="small"
                      onClick={() => void downloadDetailTableExcel()}
                      disabled={detailTableExcelExporting || detailRows.length === 0}
                      sx={hqAnalyticsExcelIconButtonSx()}
                    >
                      <ExcelIcon sx={{ fontSize: 22 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tabs value={territoryTab} onChange={(_, v) => setTerritoryTab(v)} variant="scrollable">
                  <Tab value="province" label="استان" />
                  {layer.allowsRegion ? <Tab value="region" label="منطقه" /> : null}
                  {layer.allowsSchool ? <Tab value="school" label="مدرسه" /> : null}
                </Tabs>
              </Stack>
            </Stack>

            {territoryTab !== 'province' ? (
              <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} sx={{ mb: 2 }}>
                <Autocomplete
                  size="small"
                  options={provinceOptions}
                  getOptionLabel={(o) => o.name}
                  value={provinceOptions.find((p) => p.path === territoryProvincePath) ?? null}
                  onChange={(_, v) => {
                    const path = v?.path || '';
                    setTerritoryProvincePath(path);
                    setSelectedProvincePath(path);
                    setTerritoryRegionPath('');
                    setTerritorySchoolKey('');
                  }}
                  sx={{ minWidth: 240, flex: 1 }}
                  renderInput={(params) => <TextField {...params} label="انتخاب استان" />}
                />
                {territoryTab === 'school' ? (
                  <Autocomplete
                    size="small"
                    options={regionOptionsForTerritoryTab}
                    getOptionLabel={(o) => o.name}
                    value={regionOptionsForTerritoryTab.find((r) => r.path === territoryRegionPath) ?? null}
                    onChange={(_, v) => {
                      setTerritoryRegionPath(v?.path || '');
                      setTerritorySchoolKey('');
                    }}
                    sx={{ minWidth: 240, flex: 1 }}
                    renderInput={(params) => <TextField {...params} label="انتخاب منطقه" />}
                  />
                ) : null}
              </Stack>
            ) : null}

            {territoryBreakdownLoading &&
            ((territoryTab === 'region' && territoryBreakdownLoading === 'region') ||
              (territoryTab === 'school' && territoryBreakdownLoading === 'school')) ? (
              <LinearProgress sx={{ mb: 1.5, borderRadius: 1 }} />
            ) : null}

            {territoryBarRows.length === 0 ? (
              <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
                {territoryBreakdownLoading
                  ? 'در حال بارگذاری آمار…'
                  : territoryTab === 'region' && !territoryProvincePath
                    ? 'برای مشاهده مناطق، ابتدا استان را انتخاب کنید.'
                    : territoryTab === 'school' && !territoryRegionPath
                      ? 'برای مشاهده مدارس، استان و منطقه را انتخاب کنید.'
                      : 'داده‌ای برای نمایش وجود ندارد.'}
              </Alert>
            ) : (
              <HqAnalyticsBarChartScroller rowCount={territoryBarRows.length}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={territoryBarRows} margin={HQ_ANALYTICS_BAR_CHART_MARGIN}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" interval={0} tick={renderBarCategoryTick} height={HQ_ANALYTICS_BAR_X_AXIS_HEIGHT} />
                    <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                    <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                    <Legend />
                    <Bar dataKey="total" name={config.territoryLabels.total} fill={theme.palette.primary.main} radius={[6, 6, 0, 0]}>
                      <LabelList
                        dataKey="total"
                        position="top"
                        formatter={(v: number) => (v > 0 ? v.toLocaleString('fa-IR') : '')}
                        style={{ fontSize: 10, fontWeight: 700 }}
                      />
                    </Bar>
                    <Bar dataKey="primary" name={config.territoryLabels.primary} fill={theme.palette.success.main} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </HqAnalyticsBarChartScroller>
            )}

            {(() => {
              const showTable =
                territoryTab === 'province' ||
                (territoryTab === 'region' && !!territoryProvincePath) ||
                (territoryTab === 'school' && !!territoryRegionPath);
              if (!showTable || detailRows.length === 0) return null;
              const labels = config.territoryLabels;
              return (
                <>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mt: 2, mb: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                      {config.territoryTableCaption ?? `مرتب‌شده بر اساس بیشترین ${config.cohortLabelFa}.`}
                    </Typography>
                    <Chip size="small" label={`${detailRows.length.toLocaleString('fa-IR')} ردیف`} variant="outlined" />
                  </Stack>
                <TableContainer
                  dir="rtl"
                  sx={{
                    mt: 2,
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
                        <TableCell align="center">{labels.total}</TableCell>
                        <TableCell align="center">{labels.primary}</TableCell>
                        <TableCell align="center">درصد {labels.primary}</TableCell>
                        <TableCell align="center">{labels.secondary}</TableCell>
                        <TableCell align="center">{labels.tertiary}</TableCell>
                        <TableCell align="center">{labels.quaternary}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detailRows.map((row, idx) => {
                        const drillable =
                          territoryTab === 'province' || territoryTab === 'region' || territoryTab === 'school';
                        const onRowClick = () => {
                          if (territoryTab === 'province' && layer.allowsRegion) {
                            setSelectedProvincePath(row.key);
                            setTerritoryProvincePath(row.key);
                            setTerritoryRegionPath('');
                            setTerritorySchoolKey('');
                            setTerritoryTab('region');
                          } else if (territoryTab === 'region' && layer.allowsSchool) {
                            setTerritoryRegionPath(row.key);
                            setTerritorySchoolKey('');
                            setTerritoryTab('school');
                          } else if (territoryTab === 'school') {
                            setTerritorySchoolKey(row.key);
                          }
                        };
                        return (
                        <TableRow
                          key={row.key}
                          hover
                          onClick={drillable ? onRowClick : undefined}
                          sx={drillable ? { cursor: 'pointer' } : undefined}
                        >
                          <TableCell align="center" sx={{ color: 'text.secondary', fontWeight: 800 }}>
                            {(idx + 1).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell sx={{ minWidth: 220, maxWidth: 360 }}>
                            <Typography variant="body2" fontWeight={800}>
                              {row.title}
                              {drillable ? ' ›' : ''}
                            </Typography>
                            {row.subtitle ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                                {row.subtitle}
                              </Typography>
                            ) : null}
                            <LinearProgress
                              variant="determinate"
                              value={row.total > 0 ? Math.min(100, (100 * row.primary) / row.total) : 0}
                              sx={{ mt: 1, height: 6, borderRadius: 1, maxWidth: 220 }}
                              color="success"
                            />
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 900 }}>{row.total.toLocaleString('fa-IR')}</TableCell>
                          <TableCell align="center" sx={{ color: 'success.dark', fontWeight: 900 }}>{row.primary.toLocaleString('fa-IR')}</TableCell>
                          <TableCell align="center">{pct(row.primary, row.total)}٪</TableCell>
                          <TableCell align="center">{row.secondary.toLocaleString('fa-IR')}</TableCell>
                          <TableCell align="center">{row.tertiary.toLocaleString('fa-IR')}</TableCell>
                          <TableCell align="center">{row.quaternary.toLocaleString('fa-IR')}</TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
                </>
              );
            })()}
          </Paper>

          {config.processExtraSection ? config.processExtraSection({ data, theme }) : null}

          {config.samplesTitle && (config.sampleColumns?.length ?? 0) > 0 ? (
            <Paper
              id={`hq-process-section-${config.samplesSectionId ?? 'samples'}`}
              elevation={0}
              sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', scrollMarginTop: 16 }}
            >
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
                {config.samplesTitle}
              </Typography>
              <TableContainer sx={{ maxHeight: 480 }}>
                <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                  <TableHead>
                    <TableRow>
                      {config.sampleColumns!.map((col) => (
                        <TableCell key={col.id} align={col.align}>{col.header}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {samples.map((row, idx) => (
                      <TableRow key={String(row.operationalClassId ?? row.profileId ?? idx)} hover>
                        {config.sampleColumns!.map((col) => (
                          <TableCell key={col.id} align={col.align}>{col.render(row)}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                    {!samples.length ? (
                      <TableRow>
                        <TableCell colSpan={config.sampleColumns!.length} align="center">
                          <Typography color="text.secondary" sx={{ py: 2 }}>داده‌ای یافت نشد.</Typography>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          ) : null}
          </Box>

          {guideNotes.length > 0 ? (
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                نکات گزارش
              </Typography>
              <Stack gap={0.75}>
                {guideNotes.map((note, index) => (
                  <Typography key={`${index}:${note}`} variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.8 }}>
                    {note}
                  </Typography>
                ))}
              </Stack>
            </Paper>
          ) : null}
        </>
      ) : null}
    </Box>
  );
}
