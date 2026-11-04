import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import type { SvgIconComponent } from '@mui/icons-material';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { ExcelIcon } from '../../components/icons/ExcelIcon';
import { downloadOverviewProgressHierarchyWorkbook } from '../../utils/hqReportWorkbooks';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { analyticsReportKeyFromProcess } from '../../api/hqAnalyticsAccess';
import { analyticsGrant, useAnalyticsReportGrant, useHqAnalyticsAccess } from './useHqAnalyticsAccess';
import {
  COURSE_CODES,
  LOCATION_LABELS,
  LOCATION_SCOPES,
  PERIOD_LABELS,
  PERIOD_TYPES,
  STUDENT_GENDER_OPTIONS,
} from '../../constants';
import { IRAN_PROVINCE_ORG_UNITS } from '../../config/iranProvinceOrgUnits';
import { organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import { normalizeProvincePath } from '../../utils/hqIranProvinceMapMatch';
import { navigateHqAnalyticsReport, type HqAnalyticsReportKey } from './hqAnalyticsReportNav';
import {
  loadInternshipOverviewDashboard,
  loadSchoolMajorProgressReport,
  type OverviewDashboardData,
  type OverviewFilters,
  type OverviewKpi,
  type OverviewMajorTerritoryRow,
  type OverviewTerritoryRow,
  type SchoolMajorProgressRow,
} from './hqInternshipOverviewAdapter';
import { ClsfStyleTablePager } from './ClsfStyleTablePager';
import { HqInternshipOverviewIranMap } from './HqInternshipOverviewIranMap';
import {
  ACTION_BTN_SX,
  COMPOSITION_INNER_BG,
  GENDER_COLORS,
  LOCATION_SCOPE_COLORS,
  ORG_COLORS,
  OVERVIEW_CARD_RADIUS,
  OVERVIEW_KPI_TONES,
  OVERVIEW_PAGE_BG,
  overviewCardSx,
  overviewClsfDetailTableSx,
  overviewNumericSx,
  overviewSoftTableSx,
  overviewSortLabelSx,
  PERIOD_TYPE_COLORS,
  type OverviewKpiTone,
} from './hqInternshipOverviewUi';
import { SurveyStyleFilters, type SurveyFilterField } from './hqSurveyStyleFilters';

function visibleOverviewKpis(kpis: OverviewKpi[] | undefined): OverviewKpi[] {
  return (kpis || []).filter((kpi) => kpi.id !== 'schools');
}

const ALL_PROVINCE_OPTIONS = IRAN_PROVINCE_ORG_UNITS.filter((u) => u.path !== 'IR2O2O9').map((u) => ({
  path: u.path,
  name: u.name,
}));

function provinceNameForPath(path: string, fallbackName?: string): string {
  const key = normalizeProvincePath(path);
  const org = ALL_PROVINCE_OPTIONS.find((u) => normalizeProvincePath(u.path) === key);
  if (org) return org.name;
  return organTerritoryTitle(fallbackName || path, path);
}

const EMPTY_FILTERS: OverviewFilters = {
  academicYear: '',
  periodType: '',
  locationScope: '',
  provincePath: '',
  regionPath: '',
  studentGender: '',
  orgType: '',
  grade: '',
  majorId: '',
  schoolKey: '',
};

/** فیلترهای اختصاصی تیبل — روی کل گزارش اثر نمی‌گذارند. */
type TableLocalFilters = Pick<
  OverviewFilters,
  'provincePath' | 'regionPath' | 'studentGender' | 'periodType' | 'locationScope'
>;

const EMPTY_TABLE_FILTERS: TableLocalFilters = {
  provincePath: '',
  regionPath: '',
  studentGender: '',
  periodType: '',
  locationScope: '',
};

/** وقتی فیلتر تیبل جزئیات همان فیلتر صفحه است، درخواست دوم لازم نیست. */
function detailQueryEqualsPage(page: OverviewFilters, table: TableLocalFilters): boolean {
  return (
    table.provincePath === page.provincePath &&
    table.regionPath === page.regionPath &&
    table.studentGender === page.studentGender &&
    table.periodType === page.periodType &&
    table.locationScope === page.locationScope
  );
}

function mergePageAndTableFilters(page: OverviewFilters, table: TableLocalFilters): OverviewFilters {
  return {
    ...page,
    provincePath: table.provincePath,
    regionPath: table.regionPath,
    studentGender: table.studentGender,
    periodType: table.periodType,
    locationScope: table.locationScope,
  };
}

/** فیلتر گزارش مدرسه×رشته — قلمرو و نوع/محل دوره از فیلتر تیبل یا صفحه */
function schoolMajorQueryFilters(page: OverviewFilters, table: TableLocalFilters): OverviewFilters {
  return {
    ...page,
    provincePath: table.provincePath || page.provincePath,
    regionPath: table.regionPath || page.regionPath,
    studentGender: table.studentGender || page.studentGender,
    periodType: table.periodType || page.periodType,
    locationScope: table.locationScope || page.locationScope,
  };
}

type SortKey = 'name' | 'classes' | 'students' | 'placed' | 'classified' | 'permitsIssued' | 'gradesRecorded';
type SchoolMajorSortKey =
  | 'provinceName'
  | 'regionName'
  | 'schoolName'
  | 'majorTitle'
  | 'gradeLabel'
  | 'periodTypeLabel'
  | 'locationScopeLabel'
  | 'schoolGenderLabel'
  | 'majorCount'
  | 'students'
  | 'placed'
  | 'classified'
  | 'permitted'
  | 'gradesRecorded';

type SchoolProgressSummary = {
  schoolPath: string;
  provinceName: string;
  regionName: string;
  schoolName: string;
  schoolGenderLabel: string;
  majorCount: number;
  students: number;
  placed: number;
  classified: number;
  permitted: number;
  gradesRecorded: number;
};

function progressFilterDimLabels(f: OverviewFilters) {
  return {
    periodTypeLabel: f.periodType ? PERIOD_LABELS[f.periodType] || f.periodType : 'همه',
    locationScopeLabel:
      f.locationScope === 'inside_school'
        ? 'داخل'
        : f.locationScope === 'outside_school'
          ? 'خارج'
          : f.locationScope
            ? LOCATION_LABELS[f.locationScope] || f.locationScope
            : 'همه',
    gradeLabel:
      f.grade === '11' ? 'یازدهم' : f.grade === '12' ? 'دوازدهم' : f.grade ? `پایه ${f.grade}` : 'همه',
  };
}
type EduStaffSortKey = 'name' | 'code' | 'personnel' | 'students';
type DetailScope = 'province' | 'region' | 'school';
type MajorExploreSource = 'students' | 'teachers';
type MajorExploreLevel = 'country' | 'province' | 'region' | 'school';
type MajorExploreState = {
  source: MajorExploreSource;
  majorKey: string;
  majorName: string;
  level: MajorExploreLevel;
};

const OVERVIEW_SCOPE_CHIP_SX = {
  height: 32,
  borderRadius: '999px',
  fontWeight: 800,
  fontSize: '0.75rem',
  '& .MuiChip-label': { px: 1.25 },
} as const;

type OverviewFilterField = SurveyFilterField;

type MajorExploreRow = { id: string; name: string; path: string; value: number };
type EduStaffMajorRow = { key: string; name: string; code: string; personnel: number; students: number };

function formatKpi(value: number, format: 'number' | 'percent'): string {
  if (format === 'percent') return `${value.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`;
  return value.toLocaleString('fa-IR');
}

function processShare(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, (100 * completed) / total));
}

function MajorExploreTable({
  title,
  majorName,
  level,
  rows,
  valueHeader,
  levelCounts,
  onBack,
  onSelectRow,
  onLevelChange,
}: {
  title: string;
  majorName: string;
  level: MajorExploreLevel;
  rows: MajorExploreRow[];
  valueHeader: string;
  levelCounts: { country: number; province: number; region: number; school: number };
  onBack: () => void;
  onSelectRow: (row: MajorExploreRow) => void;
  onLevelChange: (level: MajorExploreLevel) => void;
}) {
  const levelLabel =
    level === 'country' ? 'کشور' : level === 'province' ? 'استان' : level === 'region' ? 'منطقه' : 'مدرسه';
  const canDrill = level !== 'school';
  return (
    <Paper
      elevation={0}
      sx={{ ...overviewCardSx, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
    >
      <Stack gap={1} sx={{ px: 2, pt: 1.75, pb: 0, flexShrink: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0F172A' }}>
            {title}
          </Typography>
          <Button
            size="small"
            startIcon={<ChevronLeftIcon fontSize="small" sx={{ transform: 'scaleX(-1)' }} />}
            onClick={onBack}
            sx={{ ...ACTION_BTN_SX, color: '#2563EB', fontWeight: 800, flexShrink: 0 }}
          >
            بازگشت به رشته‌ها
          </Button>
        </Stack>
        <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 700 }}>
          رشته انتخاب‌شده: {majorName}
        </Typography>
        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ pb: 1.25 }}>
          {(
            [
              ['country', 'کشور', levelCounts.country],
              ['province', 'استان', levelCounts.province],
              ['region', 'منطقه', levelCounts.region],
              ['school', 'مدرسه', levelCounts.school],
            ] as const
          ).map(([key, label, count]) => {
            const active = level === key;
            return (
              <Chip
                key={key}
                size="small"
                clickable
                label={`${label} (${count.toLocaleString('fa-IR')})`}
                onClick={() => onLevelChange(key)}
                sx={{
                  ...OVERVIEW_SCOPE_CHIP_SX,
                  bgcolor: active ? '#2563EB' : '#F8FAFC',
                  color: active ? '#fff' : '#475569',
                  border: active ? '1px solid #2563EB' : '1px solid #E2E8F0',
                  '&:hover': { bgcolor: active ? '#1D4ED8' : '#F1F5F9' },
                }}
              />
            );
          })}
        </Stack>
      </Stack>
      <TableContainer sx={{ flex: 1, minHeight: 0 }}>
        <Table size="small" sx={overviewSoftTableSx}>
          <TableHead>
            <TableRow>
              <TableCell>ردیف</TableCell>
              <TableCell>{levelLabel}</TableCell>
              <TableCell>{valueHeader}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length ? (
              rows.map((row, idx) => (
                <TableRow
                  key={row.id}
                  hover={canDrill}
                  onClick={canDrill ? () => onSelectRow(row) : undefined}
                  sx={{ cursor: canDrill ? 'pointer' : 'default' }}
                >
                  <TableCell sx={{ ...overviewNumericSx, fontWeight: 700, width: 52 }}>
                    {(idx + 1).toLocaleString('fa-IR')}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, color: '#0F172A' }}>{row.name}</TableCell>
                  <TableCell sx={{ ...overviewNumericSx, fontWeight: 800 }}>
                    {row.value.toLocaleString('fa-IR')}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={3} sx={{ color: '#94A3B8', textAlign: 'center !important' }}>
                  داده‌ای برای نمایش نیست
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

function OverviewKpiCard({
  value,
  label,
  color,
  bg,
  icon,
}: {
  value: string;
  label: string;
  color: string;
  bg: string;
  icon: OverviewKpiTone['icon'];
}) {
  const Icon = icon;
  return (
    <Box
      sx={{
        bgcolor: bg,
        borderRadius: 2,
        px: 1.25,
        py: 2,
        height: '100%',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <Icon sx={{ fontSize: 34, color, mb: 1 }} />
      <Typography sx={{ fontSize: 26, fontWeight: 900, color, ...overviewNumericSx, lineHeight: 1.1 }}>
        {value}
      </Typography>
      <Typography sx={{ mt: 1, fontSize: 12, fontWeight: 700, color: '#64748B', lineHeight: 1.45 }}>
        {label}
      </Typography>
    </Box>
  );
}

function OverviewSidaStatTile({
  title,
  value,
  pctLabel,
  icon: Icon,
  iconColor,
}: {
  title: string;
  value: number;
  pctLabel: string;
  icon: SvgIconComponent;
  iconColor: string;
}) {
  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 132,
        p: 2,
        borderRadius: '12px',
        border: '1px solid #E6EDF5',
        bgcolor: '#fff',
        boxShadow: '0 6px 18px rgba(15, 35, 70, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 800, color: '#334155', lineHeight: 1.35 }}>
          {title}
        </Typography>
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: '10px',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: alpha(iconColor, 0.12),
            color: iconColor,
          }}
        >
          <Icon sx={{ fontSize: 20 }} />
        </Box>
      </Stack>
      <Typography
        sx={{
          fontSize: { xs: 28, sm: 30 },
          fontWeight: 900,
          color: '#0F172A',
          lineHeight: 1.1,
          ...overviewNumericSx,
        }}
      >
        {value.toLocaleString('fa-IR')}
      </Typography>
      <Typography sx={{ mt: 'auto', fontSize: '0.75rem', fontWeight: 700, color: '#64748B' }}>
        {pctLabel}٪ از انتخاب واحد سیدا
      </Typography>
    </Box>
  );
}

function OverviewDonut({
  title,
  segments,
  onSelect,
}: {
  title: string;
  segments: Array<{ name: string; value: number; fill: string; key: string }>;
  onSelect: (key: string) => void;
}) {
  const total = segments.reduce((s, d) => s + d.value, 0);
  const pieSegments =
    total > 0 ? segments.filter((s) => s.value > 0) : [{ key: '_empty', name: '', value: 1, fill: '#E2E8F0' }];
  const pieTotal = total;
  return (
    <Stack
      alignItems="center"
      sx={{
        minWidth: 0,
        height: '100%',
        bgcolor: COMPOSITION_INNER_BG,
        borderRadius: 2,
        px: 1.5,
        py: 1.75,
      }}
    >
      <Typography variant="body2" fontWeight={800} sx={{ mb: 1, color: '#334155', textAlign: 'center' }}>
        {title}
      </Typography>
      <Box sx={{ width: 140, height: 140, maxWidth: '100%', position: 'relative' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieSegments}
              dataKey="value"
              innerRadius={44}
              outerRadius={66}
              paddingAngle={2.5}
              startAngle={90}
              endAngle={-270}
              stroke="none"
            >
              {pieSegments.map((s) => (
                <Cell
                  key={s.key}
                  fill={s.fill}
                  cursor={s.key === '_empty' ? 'default' : 'pointer'}
                  onClick={() => {
                    if (s.key !== '_empty') onSelect(s.key);
                  }}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </Box>
      <Stack gap={0.75} sx={{ mt: 1.25, width: '100%', maxWidth: 168 }}>
        {segments.map((s) => {
          const p = pieTotal > 0 ? (100 * s.value) / pieTotal : 0;
          return (
            <Stack
              key={s.key}
              direction="row"
              alignItems="center"
              gap={0.75}
              onClick={() => onSelect(s.key)}
              sx={{ cursor: 'pointer' }}
            >
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: s.fill, flexShrink: 0 }} />
              <Typography variant="caption" sx={{ flex: 1, color: '#475569', fontWeight: 700, minWidth: 0 }} noWrap>
                {s.name}
              </Typography>
              <Typography variant="caption" fontWeight={800} sx={{ color: '#64748B', ...overviewNumericSx }}>
                {s.value.toLocaleString('fa-IR')}
              </Typography>
              <Typography
                variant="caption"
                fontWeight={800}
                sx={{ color: '#0F172A', minWidth: 28, textAlign: 'left', ...overviewNumericSx }}
              >
                {p.toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪
              </Typography>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

export function HqInternshipOverviewReportPage() {
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-analytics');
  const access = useHqAnalyticsAccess();
  const layer = useAnalyticsReportGrant('overview');
  const detailsRef = useRef<HTMLDivElement>(null);
  const [filters, setFilters] = useState<OverviewFilters>(EMPTY_FILTERS);
  const [detailFilters, setDetailFilters] = useState<TableLocalFilters>(EMPTY_TABLE_FILTERS);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<OverviewDashboardData | null>(null);
  const [detailData, setDetailData] = useState<OverviewDashboardData | null>(null);
  const [schoolMajorRows, setSchoolMajorRows] = useState<SchoolMajorProgressRow[]>([]);
  const [schoolMajorLoading, setSchoolMajorLoading] = useState(false);
  const [schoolMajorErr, setSchoolMajorErr] = useState<string | null>(null);
  const [progressExcelLoading, setProgressExcelLoading] = useState(false);
  /** مرحله ۲: رشته‌های یک مدرسه — خالی = لیست مدارس */
  const [selectedSchoolPath, setSelectedSchoolPath] = useState('');
  const [eduStaffSelectedMajor, setEduStaffSelectedMajor] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('students');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [schoolMajorSortKey, setSchoolMajorSortKey] = useState<SchoolMajorSortKey>('students');
  const [schoolMajorSortDir, setSchoolMajorSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [eduStaffSortKey, setEduStaffSortKey] = useState<EduStaffSortKey>('personnel');
  const [eduStaffSortDir, setEduStaffSortDir] = useState<'asc' | 'desc'>('desc');
  const [eduStaffPage, setEduStaffPage] = useState(0);
  const [eduStaffRowsPerPage, setEduStaffRowsPerPage] = useState(20);
  const [majorsOpen, setMajorsOpen] = useState(false);
  const [teacherMajorsOpen, setTeacherMajorsOpen] = useState(false);
  const [detailScope, setDetailScope] = useState<DetailScope>('province');
  const [majorExplore, setMajorExplore] = useState<MajorExploreState | null>(null);
  const majorExploreBaselineRef = useRef<Pick<OverviewFilters, 'provincePath' | 'regionPath' | 'schoolKey' | 'majorId'> | null>(
    null,
  );

  const patchFilter = useCallback((patch: Partial<OverviewFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const patchDetailFilters = useCallback((patch: Partial<TableLocalFilters>) => {
    setDetailFilters((prev) => ({ ...prev, ...patch }));
    setPage(0);
  }, []);

  const enterMajorExplore = useCallback(
    (source: MajorExploreSource, majorKey: string, majorName: string) => {
      majorExploreBaselineRef.current = {
        provincePath: filters.provincePath,
        regionPath: filters.regionPath,
        schoolKey: filters.schoolKey,
        majorId: filters.majorId,
      };
      setMajorExplore({ source, majorKey, majorName, level: 'country' });
      patchFilter({ majorId: majorKey, provincePath: '', regionPath: '', schoolKey: '' });
    },
    [filters.provincePath, filters.regionPath, filters.schoolKey, filters.majorId, patchFilter],
  );

  const exitMajorExplore = useCallback(() => {
    const baseline = majorExploreBaselineRef.current;
    majorExploreBaselineRef.current = null;
    setMajorExplore(null);
    patchFilter({
      majorId: baseline?.majorId || '',
      provincePath: baseline?.provincePath || '',
      regionPath: baseline?.regionPath || '',
      schoolKey: baseline?.schoolKey || '',
    });
  }, [patchFilter]);

  const onMajorExploreSelectRow = useCallback(
    (row: MajorExploreRow) => {
      setMajorExplore((prev) => {
        if (!prev || prev.level === 'school') return prev;
        if (prev.level === 'country') {
          // از خلاصه کشور به تفکیک استان
          return { ...prev, level: 'province' };
        }
        if (prev.level === 'province') {
          if (!layer.allowsRegion) return prev;
          patchFilter({ provincePath: row.path, regionPath: '', schoolKey: '' });
          return { ...prev, level: 'region' };
        }
        if (!layer.allowsSchool) return prev;
        patchFilter({ regionPath: row.path, schoolKey: '' });
        return { ...prev, level: 'school' };
      });
    },
    [patchFilter, layer.allowsRegion, layer.allowsSchool],
  );

  const onMajorExploreLevelChange = useCallback(
    (level: MajorExploreLevel) => {
      setMajorExplore((prev) => {
        if (!prev) return prev;
        if (level === 'country') {
          patchFilter({ provincePath: '', regionPath: '', schoolKey: '' });
        } else if (level === 'province') {
          patchFilter({ regionPath: '', schoolKey: '' });
        }
        return { ...prev, level };
      });
    },
    [patchFilter],
  );

  const loadSeqRef = useRef(0);
  const [territoryLoading, setTerritoryLoading] = useState(false);

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setTerritoryLoading(false);
    setErr(null);
    const richMode = filters.majorId ? 'full' : 'summary';
    try {
      // مرحله ۱: KPI/فرایند سریع — صفحه سفید نماند
      const shell = await loadInternshipOverviewDashboard(filters, { mode: 'shell' });
      if (seq !== loadSeqRef.current) return;
      setData(shell);
      setLoading(false);

      // مرحله ۲: جداول/نقشه — اگر طول کشید یا خطا، KPIها می‌مانند
      setTerritoryLoading(true);
      try {
        const full = await loadInternshipOverviewDashboard(filters, { mode: richMode });
        if (seq !== loadSeqRef.current) return;
        setData(full);
      } catch (e) {
        if (seq !== loadSeqRef.current) return;
        // KPI آمده؛ فقط هشدار برای بخش قلمرو
        setErr(
          e instanceof Error
            ? `${e.message} (شاخص‌های اصلی آماده‌اند؛ جدول/نقشه کامل نشد)`
            : 'جدول قلمرو کامل نشد؛ شاخص‌های اصلی آماده‌اند',
        );
      } finally {
        if (seq === loadSeqRef.current) setTerritoryLoading(false);
      }
    } catch (e) {
      if (seq !== loadSeqRef.current) return;
      setErr(e instanceof Error ? e.message : 'بارگذاری گزارش جامع انجام نشد');
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 350);
    return () => window.clearTimeout(t);
  }, [load]);

  // تیبل جزئیات فیلتر مستقل دارد؛ فقط وقتی نتیجهٔ merge با دادهٔ صفحه یکی است درخواست دوم نزن
  useEffect(() => {
    let cancelled = false;
    // فیلتر تیبل خالی = قلمرو ملی در merge (عمداً province صفحه را پاک می‌کند) — رفتار قبلی حفظ شود
    if (detailQueryEqualsPage(filters, detailFilters)) {
      setDetailData(null);
      setDetailLoading(false);
      return undefined;
    }
    setDetailLoading(true);
    void (async () => {
      try {
        const next = await loadInternshipOverviewDashboard(mergePageAndTableFilters(filters, detailFilters), {
          mode: 'summary',
        });
        if (!cancelled) setDetailData(next);
      } catch {
        if (!cancelled) setDetailData(null);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters, detailFilters]);

  // حالت A — مدرسه×رشته (نیاز به استان/منطقه/مدرسه)
  useEffect(() => {
    let cancelled = false;
    const query = schoolMajorQueryFilters(filters, detailFilters);
    const hasTerritory = Boolean(query.provincePath || query.regionPath || query.schoolKey);
    if (!layer.allowsSchool || !hasTerritory) {
      setSchoolMajorRows([]);
      setSchoolMajorErr(null);
      setSchoolMajorLoading(false);
      setSelectedSchoolPath('');
      return undefined;
    }
    setSchoolMajorLoading(true);
    setSchoolMajorErr(null);
    setSelectedSchoolPath('');
    setPage(0);
    void (async () => {
      try {
        const next = await loadSchoolMajorProgressReport(query);
        if (!cancelled) {
          setSchoolMajorRows(next.rows);
          setSchoolMajorErr(null);
        }
      } catch (e) {
        if (!cancelled) {
          setSchoolMajorRows([]);
          setSchoolMajorErr(e instanceof Error ? e.message : 'بارگذاری پیشرفت مدرسه×رشته انجام نشد');
        }
      } finally {
        if (!cancelled) setSchoolMajorLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters, detailFilters, layer.allowsSchool]);

  const provinceOptions = useMemo(() => {
    const byPath = new Map<string, { path: string; name: string }>();
    for (const u of ALL_PROVINCE_OPTIONS) {
      byPath.set(normalizeProvincePath(u.path), { path: u.path, name: u.name });
    }
    for (const r of data?.detailTables.province || []) {
      const key = normalizeProvincePath(r.path);
      if (!key || byPath.has(key)) continue;
      byPath.set(key, { path: r.path, name: provinceNameForPath(r.path, r.name) });
    }
    if (filters.provincePath) {
      const key = normalizeProvincePath(filters.provincePath);
      if (key && !byPath.has(key)) {
        byPath.set(key, { path: filters.provincePath, name: provinceNameForPath(filters.provincePath) });
      }
    }
    return [...byPath.values()].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [data, filters.provincePath]);

  const [regionDirectory, setRegionDirectory] = useState<Array<{ path: string; name: string }>>([]);
  useEffect(() => {
    setRegionDirectory((data?.detailTables.region || []).map((r) => ({ path: r.path, name: r.name })));
  }, [data]);

  const buildTableFilterFields = useCallback(
    (
      tableFilters: TableLocalFilters,
      patch: (p: Partial<TableLocalFilters>) => void,
    ): OverviewFilterField[] => {
      const selectedProvince =
        provinceOptions.find(
          (p) =>
            p.path === tableFilters.provincePath ||
            normalizeProvincePath(p.path) === normalizeProvincePath(tableFilters.provincePath),
        )?.path || tableFilters.provincePath;
      const provinceName =
        provinceOptions.find((p) => p.path === selectedProvince)?.name ||
        (selectedProvince ? provinceNameForPath(selectedProvince) : '');
      const regionOpts = (regionDirectory.length ? regionDirectory : data?.detailTables.region || [])
        .filter((r) => {
          const prefix = normalizeProvincePath(tableFilters.provincePath);
          if (!prefix) return true;
          const path = normalizeProvincePath(r.path);
          return path === prefix || path.startsWith(prefix);
        })
        .map((r) => ({ path: r.path, name: organTerritoryTitle(r.name, r.path) }));

      return [
        {
          key: 'provincePath',
          label: 'استان',
          value: selectedProvince,
          display: provinceName,
          emptyLabel: 'همه استان‌ها',
          options: provinceOptions.map((o) => ({ value: o.path, label: o.name })),
          onChange: (v) => patch({ provincePath: v, regionPath: '' }),
          onClear: () => patch({ provincePath: '', regionPath: '' }),
        },
        ...(layer.allowsRegion
          ? [
              {
                key: 'regionPath',
                label: 'منطقه',
                value: tableFilters.regionPath,
                display: organTerritoryTitle(null, tableFilters.regionPath),
                emptyLabel: 'همه مناطق',
                disabled: !tableFilters.provincePath,
                options: regionOpts.map((o) => ({ value: o.path, label: o.name })),
                onChange: (v: string) => patch({ regionPath: v }),
                onClear: () => patch({ regionPath: '' }),
              },
            ]
          : []),
        {
          key: 'studentGender',
          label: 'جنسیت',
          value: tableFilters.studentGender,
          display:
            STUDENT_GENDER_OPTIONS.find((o) => o.value === tableFilters.studentGender)?.label ||
            tableFilters.studentGender,
          options: STUDENT_GENDER_OPTIONS.filter((g) => g.value !== 'both').map((o) => ({
            value: o.value,
            label: o.label,
          })),
          onChange: (v) => patch({ studentGender: v }),
          onClear: () => patch({ studentGender: '' }),
        },
        {
          key: 'periodType',
          label: 'نوع دوره',
          value: tableFilters.periodType,
          display:
            PERIOD_TYPES.find((o) => o.value === tableFilters.periodType)?.label ||
            PERIOD_LABELS[tableFilters.periodType] ||
            tableFilters.periodType,
          options: PERIOD_TYPES.map((o) => ({ value: o.value, label: o.label })),
          onChange: (v) => patch({ periodType: v }),
          onClear: () => patch({ periodType: '' }),
        },
        {
          key: 'locationScope',
          label: 'محل دوره',
          value: tableFilters.locationScope,
          display:
            LOCATION_SCOPES.find((o) => o.value === tableFilters.locationScope)?.label ||
            tableFilters.locationScope,
          options: LOCATION_SCOPES.map((o) => ({
            value: o.value,
            label: o.value === 'inside_school' ? 'داخل' : o.value === 'outside_school' ? 'خارج' : o.label,
          })),
          onChange: (v) => patch({ locationScope: v }),
          onClear: () => patch({ locationScope: '' }),
        },
      ];
    },
    [provinceOptions, regionDirectory, data, layer.allowsRegion],
  );


  const detailFilterFields = useMemo(
    () => buildTableFilterFields(detailFilters, patchDetailFilters),
    [buildTableFilterFields, detailFilters, patchDetailFilters],
  );

  const detailSource = detailData || data;
  const detailRows = useMemo(() => {
    // سطح استان = تفکیک ۳۲ استان (کاتالوگ + متریک API)
    if (detailScope === 'province') {
      const fromApi = detailSource?.detailTables.province || [];
      const byPath = new Map<string, OverviewTerritoryRow>();
      for (const row of fromApi) {
        const key = normalizeProvincePath(row.path);
        if (key) byPath.set(key, row);
      }
      const list: OverviewTerritoryRow[] = IRAN_PROVINCE_ORG_UNITS.map((p) => {
        const existing = byPath.get(normalizeProvincePath(p.path));
        if (existing) {
          return {
            ...existing,
            id: existing.id || p.path,
            path: existing.path || p.path,
            name: provinceNameForPath(p.path, existing.name),
          };
        }
        return {
          id: p.path,
          name: p.name,
          path: p.path,
          classes: 0,
          students: 0,
          placed: 0,
          classified: 0,
          permitsIssued: 0,
          gradesRecorded: 0,
        } satisfies OverviewTerritoryRow;
      });
      list.sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'string' && typeof bv === 'string') {
          return sortDir === 'asc' ? av.localeCompare(bv, 'fa') : bv.localeCompare(av, 'fa');
        }
        return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
      });
      return list;
    }
    const source = detailSource?.detailTables[detailScope] || [];
    const list = [...source];
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv, 'fa') : bv.localeCompare(av, 'fa');
      }
      return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [detailSource, detailScope, sortKey, sortDir]);

  // سطح تیبل جزئیات فقط از فیلتر همان تیبل پیروی می‌کند
  useEffect(() => {
    if (detailFilters.regionPath && layer.allowsSchool) {
      setDetailScope('school');
      return;
    }
    if (detailFilters.provincePath && layer.allowsRegion) {
      setDetailScope('region');
      return;
    }
    setDetailScope('province');
  }, [detailFilters.provincePath, detailFilters.regionPath, layer.allowsRegion, layer.allowsSchool]);

  const pagedRows = detailRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const handleDetailSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
    setPage(0);
  };

  const schoolProgressSummaries = useMemo((): SchoolProgressSummary[] => {
    const bySchool = new Map<string, SchoolProgressSummary & { _majors: Set<string> }>();
    for (const row of schoolMajorRows) {
      const key = row.schoolPath || row.schoolName;
      if (!key) continue;
      const prev = bySchool.get(key);
      if (prev) {
        if (row.majorId) prev._majors.add(row.majorId);
        prev.majorCount = prev._majors.size;
        prev.students += row.students;
        prev.placed += row.placed;
        prev.classified += row.classified;
        prev.permitted += row.permitted;
        prev.gradesRecorded += row.gradesRecorded;
      } else {
        bySchool.set(key, {
          schoolPath: row.schoolPath,
          provinceName: row.provinceName,
          regionName: row.regionName,
          schoolName: row.schoolName,
          schoolGenderLabel: row.schoolGenderLabel,
          majorCount: 1,
          students: row.students,
          placed: row.placed,
          classified: row.classified,
          permitted: row.permitted,
          gradesRecorded: row.gradesRecorded,
          _majors: new Set(row.majorId ? [row.majorId] : []),
        });
      }
    }
    return [...bySchool.values()].map(({ _majors: _m, ...rest }) => rest);
  }, [schoolMajorRows]);

  const schoolSummaryByPath = useMemo(() => {
    const map = new Map<string, SchoolProgressSummary>();
    for (const s of schoolProgressSummaries) map.set(s.schoolPath, s);
    return map;
  }, [schoolProgressSummaries]);

  const selectedSchoolSummary = useMemo(() => {
    if (!selectedSchoolPath) return null;
    const fromMajors = schoolProgressSummaries.find((s) => s.schoolPath === selectedSchoolPath);
    if (fromMajors) return fromMajors;
    const territory = (detailSource?.detailTables.school || []).find((s) => s.path === selectedSchoolPath);
    if (!territory) {
      return {
        schoolPath: selectedSchoolPath,
        provinceName: '',
        regionName: '',
        schoolName: 'مدرسه انتخاب‌شده',
        schoolGenderLabel: '',
        majorCount: 0,
        students: 0,
        placed: 0,
        classified: 0,
        permitted: 0,
        gradesRecorded: 0,
      } satisfies SchoolProgressSummary;
    }
    return {
      schoolPath: territory.path,
      provinceName: '',
      regionName: '',
      schoolName: territory.name,
      schoolGenderLabel: '',
      majorCount: 0,
      students: territory.students,
      placed: territory.placed,
      classified: territory.classified,
      permitted: territory.permitsIssued,
      gradesRecorded: territory.gradesRecorded,
    } satisfies SchoolProgressSummary;
  }, [schoolProgressSummaries, selectedSchoolPath, detailSource]);

  const schoolMajorDrillRows = useMemo(() => {
    if (!selectedSchoolPath) return [];
    return schoolMajorRows.filter((r) => r.schoolPath === selectedSchoolPath);
  }, [schoolMajorRows, selectedSchoolPath]);

  const sortedSchoolMajorRows = useMemo(() => {
    const list = [...schoolMajorDrillRows];
    list.sort((a, b) => {
      const av = a[schoolMajorSortKey === 'majorCount' ? 'majorTitle' : schoolMajorSortKey];
      const bv = b[schoolMajorSortKey === 'majorCount' ? 'majorTitle' : schoolMajorSortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return schoolMajorSortDir === 'asc' ? av.localeCompare(bv, 'fa') : bv.localeCompare(av, 'fa');
      }
      return schoolMajorSortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [schoolMajorDrillRows, schoolMajorSortKey, schoolMajorSortDir]);

  const pagedProgressRows = sortedSchoolMajorRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const handleSchoolMajorSort = (key: SchoolMajorSortKey) => {
    if (schoolMajorSortKey === key) setSchoolMajorSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSchoolMajorSortKey(key);
      setSchoolMajorSortDir(
        key === 'provinceName' ||
          key === 'regionName' ||
          key === 'schoolName' ||
          key === 'majorTitle' ||
          key === 'gradeLabel' ||
          key === 'periodTypeLabel' ||
          key === 'locationScopeLabel' ||
          key === 'schoolGenderLabel'
          ? 'asc'
          : 'desc',
      );
    }
    setPage(0);
  };

  const openSchoolMajors = (schoolPath: string) => {
    setSelectedSchoolPath(schoolPath);
    setDetailScope('school');
    setSchoolMajorSortKey('students');
    setSchoolMajorSortDir('desc');
    setPage(0);
  };

  const backToSchoolList = () => {
    setSelectedSchoolPath('');
    setSchoolMajorSortKey('students');
    setSchoolMajorSortDir('desc');
    setPage(0);
  };

  const schoolMajorTerritoryReady = Boolean(
    detailFilters.provincePath ||
      detailFilters.regionPath ||
      filters.provincePath ||
      filters.regionPath ||
      filters.schoolKey,
  );

  const eduStaffSource = data;
  const eduStaffRows = useMemo(() => {
    const byKey = new Map<string, EduStaffMajorRow>();
    for (const m of eduStaffSource?.composition.majors || []) {
      const key = String(m.key || '').trim();
      if (!key) continue;
      byKey.set(key, {
        key,
        name: m.name,
        code: m.code || COURSE_CODES[m.name] || key,
        personnel: 0,
        students: Number(m.value) || 0,
      });
    }
    for (const m of eduStaffSource?.composition.artTeacherMajors || []) {
      const key = String(m.key || '').trim();
      if (!key) continue;
      const prev = byKey.get(key);
      if (prev) {
        prev.personnel = Number(m.value) || 0;
        if (!prev.name) prev.name = m.name;
        if (!prev.code) prev.code = m.code || COURSE_CODES[m.name] || key;
      } else {
        byKey.set(key, {
          key,
          name: m.name,
          code: m.code || COURSE_CODES[m.name] || key,
          personnel: Number(m.value) || 0,
          students: 0,
        });
      }
    }
    const list = [...byKey.values()].filter((r) => r.personnel > 0 || r.students > 0);
    list.sort((a, b) => {
      const av = a[eduStaffSortKey];
      const bv = b[eduStaffSortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return eduStaffSortDir === 'asc' ? av.localeCompare(bv, 'fa') : bv.localeCompare(av, 'fa');
      }
      return eduStaffSortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [eduStaffSource, eduStaffSortKey, eduStaffSortDir]);

  const pagedEduStaffRows = eduStaffRows.slice(
    eduStaffPage * eduStaffRowsPerPage,
    eduStaffPage * eduStaffRowsPerPage + eduStaffRowsPerPage,
  );

  const handleEduStaffSort = (key: EduStaffSortKey) => {
    if (eduStaffSortKey === key) setEduStaffSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setEduStaffSortKey(key);
      setEduStaffSortDir(key === 'name' || key === 'code' ? 'asc' : 'desc');
    }
    setEduStaffPage(0);
  };

  const goProcess = (report: Exclude<HqAnalyticsReportKey, 'overview' | 'performance'>) => {
    navigateHqAnalyticsReport(report);
  };


  const downloadProgressExcel = () => {
    void (async () => {
      setProgressExcelLoading(true);
      setSchoolMajorErr(null);
      try {
        const tables = detailSource?.detailTables;
        const query = schoolMajorQueryFilters(filters, detailFilters);
        const hasTerritory = Boolean(query.provincePath || query.regionPath || query.schoolKey);

        let majorRows: SchoolMajorProgressRow[] = [];
        let majorLoadErr: string | null = null;
        if (hasTerritory && layer.allowsSchool) {
          try {
            const all = (await loadSchoolMajorProgressReport(query)).rows;
            majorRows = selectedSchoolPath
              ? all.filter((r) => r.schoolPath === selectedSchoolPath)
              : all;
          } catch (e) {
            majorLoadErr = e instanceof Error ? e.message : 'بارگذاری مدرسه×رشته برای اکسل انجام نشد';
          }
        }

        const hasMetric = (r: OverviewTerritoryRow) =>
          Boolean(r.students || r.classes || r.placed || r.classified || r.permitsIssued || r.gradesRecorded);

        const apiProvinces = tables?.province || [];
        const provinces =
          detailScope === 'province' && !selectedSchoolPath
            ? apiProvinces.length
              ? apiProvinces
              : detailRows.filter(hasMetric)
            : apiProvinces;
        const regions =
          detailScope === 'region' && !selectedSchoolPath
            ? detailRows
            : tables?.region || [];
        const schools =
          detailScope === 'school' && !selectedSchoolPath
            ? detailRows
            : tables?.school || [];

        if (!majorRows.length && !provinces.length && !regions.length && !schools.length) {
          throw new Error(
            majorLoadErr ||
              (hasTerritory
                ? 'ردیفی برای خروجی اکسل نیست.'
                : 'برای خروجی سلسله‌مراتبی (منطقه / مدرسه / رشته)، ابتدا یک استان یا منطقه را انتخاب کنید.'),
          );
        }
        if (majorLoadErr && majorRows.length === 0) {
          setSchoolMajorErr(majorLoadErr);
        }

        const schoolGenderByPath: Record<string, string> = {};
        for (const row of majorRows) {
          if (row.schoolPath && row.schoolGenderLabel && !schoolGenderByPath[row.schoolPath]) {
            schoolGenderByPath[row.schoolPath] = row.schoolGenderLabel;
          }
        }
        await downloadOverviewProgressHierarchyWorkbook({
          provinces,
          regions,
          schools,
          schoolMajorRows: majorRows,
          filters: query,
          schoolGenderByPath,
        });
      } catch (e) {
        setSchoolMajorErr(e instanceof Error ? e.message : 'خروجی اکسل انجام نشد');
      } finally {
        setProgressExcelLoading(false);
      }
    })();
  };

  const selectTerritory = (row: OverviewTerritoryRow) => {
    setSelectedSchoolPath('');
    if (detailScope === 'province') {
      if (!layer.allowsRegion) return;
      patchDetailFilters({ provincePath: row.path, regionPath: '' });
    } else if (detailScope === 'region') {
      if (!layer.allowsSchool) return;
      patchDetailFilters({ regionPath: row.path });
    }
    setPage(0);
  };

  if (!territoryAccess.canView) {
    return (
      <Box dir="rtl" sx={{ p: 3 }}>
        <Alert severity="warning">دسترسی به گزارش تحلیلی برای نقش فعال شما فعال نیست.</Alert>
      </Box>
    );
  }

  const genderDonut = (
    data?.composition.gender?.length
      ? data.composition.gender
      : [
          { key: 'female', name: 'دختر', value: 0 },
          { key: 'male', name: 'پسر', value: 0 },
        ]
  ).map((s) => ({
    key: s.key,
    name: s.name,
    value: s.value,
    fill:
      s.key === 'female'
        ? GENDER_COLORS.female
        : s.key === 'unknown'
          ? GENDER_COLORS.unknown
          : GENDER_COLORS.male,
  }));
  const orgDonut = ['private', 'governmental'].map((key) => {
    const s = (data?.composition.orgType || []).find((row) => row.key === key);
    return {
      key,
      name: key === 'private' ? 'خصوصی' : 'دولتی',
      value: s?.value ?? 0,
      fill: key === 'private' ? ORG_COLORS.private : ORG_COLORS.governmental,
    };
  });
  const locationDonut = ['inside_school', 'outside_school'].map((key) => {
    const s = (data?.composition.locationScope || []).find((row) => row.key === key);
    return {
      key,
      name: key === 'inside_school' ? 'داخل' : 'خارج',
      value: s?.value ?? 0,
      fill: key === 'inside_school' ? LOCATION_SCOPE_COLORS.inside_school : LOCATION_SCOPE_COLORS.outside_school,
    };
  });
  const periodDonut = ['during_year', 'summer'].map((key) => {
    const s = (data?.composition.periodType || []).find((row) => row.key === key);
    return {
      key,
      name: key === 'summer' ? 'تابستان' : 'ضمن سال',
      value: s?.value ?? 0,
      fill: key === 'summer' ? PERIOD_TYPE_COLORS.summer : PERIOD_TYPE_COLORS.during_year,
    };
  });
  const majorRows = (data?.composition.majors || []).map((m) => ({
    ...m,
    code: m.code || COURSE_CODES[m.name] || m.key || '',
  }));
  const topMajors = majorsOpen ? majorRows : majorRows.slice(0, 5);
  const teacherMajorRows = (data?.composition.artTeacherMajors || []).map((m) => ({
    ...m,
    code: m.code || COURSE_CODES[m.name] || m.key || '',
  }));
  const topTeacherMajors = teacherMajorsOpen ? teacherMajorRows : teacherMajorRows.slice(0, 5);

  const pathPrefix = (path: string) => normalizeProvincePath(path);

  const filterByAncestor = <T extends { path: string }>(rows: T[], ancestorPath: string): T[] => {
    const prefix = pathPrefix(ancestorPath);
    if (!prefix) return rows;
    return rows.filter((r) => {
      const p = pathPrefix(r.path);
      return p === prefix || p.startsWith(prefix);
    });
  };

  const studentProvinceRows: MajorExploreRow[] = (data?.detailTables.province || []).map((r) => ({
    id: r.id,
    name: r.name,
    path: r.path,
    value: r.students,
  }));
  const studentRegionRows: MajorExploreRow[] = filterByAncestor(
    (data?.detailTables.region || []).map((r) => ({
      id: r.id,
      name: r.name,
      path: r.path,
      value: r.students,
    })),
    filters.provincePath,
  );
  const studentSchoolRows: MajorExploreRow[] = filterByAncestor(
    filterByAncestor(
      (data?.detailTables.school || []).map((r) => ({
        id: r.id,
        name: r.name,
        path: r.path,
        value: r.students,
      })),
      filters.provincePath,
    ),
    filters.regionPath,
  );

  const teacherProvinceRows: MajorExploreRow[] = (data?.artTeacherDetailTables?.province || []).map((r) => ({
    id: r.id,
    name: r.name,
    path: r.path,
    value: r.value,
  }));
  const teacherRegionRows: MajorExploreRow[] = filterByAncestor(
    (data?.artTeacherDetailTables?.region || []).map((r: OverviewMajorTerritoryRow) => ({
      id: r.id,
      name: r.name,
      path: r.path,
      value: r.value,
    })),
    filters.provincePath,
  );
  const teacherSchoolRows: MajorExploreRow[] = filterByAncestor(
    filterByAncestor(
      (data?.artTeacherDetailTables?.school || []).map((r: OverviewMajorTerritoryRow) => ({
        id: r.id,
        name: r.name,
        path: r.path,
        value: r.value,
      })),
      filters.provincePath,
    ),
    filters.regionPath,
  );

  const studentCountryRows: MajorExploreRow[] = majorExplore?.source === 'students'
    ? [
        {
          id: 'country',
          name: 'کل کشور',
          path: '',
          value: studentProvinceRows.reduce((s, r) => s + r.value, 0),
        },
      ]
    : [];
  const teacherCountryRows: MajorExploreRow[] = majorExplore?.source === 'teachers'
    ? [
        {
          id: 'country',
          name: 'کل کشور',
          path: '',
          value: teacherProvinceRows.reduce((s, r) => s + r.value, 0),
        },
      ]
    : [];

  const studentExploreRows: MajorExploreRow[] =
    majorExplore?.source === 'students'
      ? majorExplore.level === 'country'
        ? studentCountryRows
        : majorExplore.level === 'province'
          ? studentProvinceRows
          : majorExplore.level === 'region'
            ? studentRegionRows
            : studentSchoolRows
      : [];

  const teacherExploreRows: MajorExploreRow[] =
    majorExplore?.source === 'teachers'
      ? majorExplore.level === 'country'
        ? teacherCountryRows
        : majorExplore.level === 'province'
          ? teacherProvinceRows
          : majorExplore.level === 'region'
            ? teacherRegionRows
            : teacherSchoolRows
      : [];

  const studentLevelCounts = {
    country: studentCountryRows.length,
    province: studentProvinceRows.length,
    region: studentRegionRows.length,
    school: studentSchoolRows.length,
  };
  const teacherLevelCounts = {
    country: teacherCountryRows.length,
    province: teacherProvinceRows.length,
    region: teacherRegionRows.length,
    school: teacherSchoolRows.length,
  };
  const progressDims = progressFilterDimLabels(schoolMajorQueryFilters(filters, detailFilters));

  return (
    <Box dir="rtl" sx={{ p: { xs: 1.5, md: 2 }, bgcolor: 'transparent' }}>
      {loading || territoryLoading || detailLoading ? (
        <LinearProgress sx={{ mb: 1, borderRadius: 1 }} />
      ) : null}
      {loading ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          در حال آماده‌سازی شاخص‌های اصلی… فیلتر استان/منطقه معمولاً سرعت را بالا می‌برد.
        </Alert>
      ) : null}
      {!loading && territoryLoading ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          شاخص‌ها آماده‌اند؛ نقشه و جداول قلمرو در حال تکمیل است…
        </Alert>
      ) : null}
      {!loading && !territoryLoading && detailLoading ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          جدول جزئیات با فیلتر جداگانه در حال به‌روزرسانی است…
        </Alert>
      ) : null}
      {err ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr(null)}>
          {err}
        </Alert>
      ) : null}
      {!loading && data?.notes?.length ? (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          {data.notes.map((note, i) => (
            <Typography key={i} variant="body2" component="div" sx={{ lineHeight: 1.7 }}>
              {note}
            </Typography>
          ))}
        </Alert>
      ) : null}

      <Box sx={{ mb: 2 }}>
        <Stack gap={0.4}>
          <Typography sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 900, color: '#0F172A', lineHeight: 1.3 }}>
            گزارش جامع دوره کارورزی
          </Typography>
          <Typography variant="body2" sx={{ color: '#64748B', maxWidth: 640, lineHeight: 1.7 }}>
            نمای کلی دوره، فرآیندها و آمار استان‌ها و مناطق
          </Typography>
        </Stack>
      </Box>

      <Paper elevation={0} sx={{ ...overviewCardSx, p: 2, mb: 2.25 }}>
        <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5, color: '#0F172A' }}>
          نمای کلی دوره
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(4, minmax(0, 1fr))',
              lg: `repeat(${Math.max(visibleOverviewKpis(data?.kpis).length || 7, 1)}, minmax(0, 1fr))`,
            },
            gap: { xs: 1.5, lg: 2 },
          }}
        >
          {visibleOverviewKpis(data?.kpis).map((kpi) => {
            const tone = OVERVIEW_KPI_TONES[kpi.id] || OVERVIEW_KPI_TONES.students;
            return (
              <OverviewKpiCard
                key={kpi.id}
                value={formatKpi(kpi.value, kpi.format)}
                label={kpi.label}
                color={tone.value}
                bg={tone.bg}
                icon={tone.icon}
              />
            );
          })}
        </Box>
      </Paper>

      {/* ردیف ۱: نقشه (بزرگ‌تر) | فرآیندها */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.2fr) minmax(0, 1fr)' },
          gap: 2.5,
          mb: 2.5,
          alignItems: 'stretch',
        }}
      >
        <Box sx={{ minWidth: 0, minHeight: { lg: 470 }, display: 'flex', flexDirection: 'column', '& > *': { flex: 1, minHeight: 0 } }}>
          <HqInternshipOverviewIranMap
            rows={data?.detailTables.province || []}
            selectedPath={filters.provincePath}
            onSelect={(row) => {
              const current = normalizeProvincePath(filters.provincePath);
              const next = normalizeProvincePath(row.path);
              if (current && current === next) {
                patchFilter({ provincePath: '', regionPath: '', schoolKey: '' });
                return;
              }
              const catalogPath =
                provinceOptions.find((p) => normalizeProvincePath(p.path) === next)?.path || row.path;
              patchFilter({ provincePath: catalogPath, regionPath: '', schoolKey: '' });
            }}
          />
        </Box>
        <Box sx={{ minWidth: 0, minHeight: { lg: 470 }, display: 'flex', flexDirection: 'column' }}>
          <Paper elevation={0} sx={{ ...overviewCardSx, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, pt: 1.75, pb: 1, flexShrink: 0 }}>
              <Typography variant="subtitle1" fontWeight={800}>
                وضعیت فرآیندها
              </Typography>
            </Stack>
            <TableContainer sx={{ flex: 1 }}>
              <Table size="small" sx={overviewSoftTableSx}>
                <TableHead>
                  <TableRow>
                    <TableCell>فرآیند</TableCell>
                    <TableCell>انجام‌شده</TableCell>
                    <TableCell>انجام‌نشده</TableCell>
                    <TableCell sx={{ minWidth: 132 }}>انجام‌شده از کل</TableCell>
                    <TableCell>عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(data?.processes || []).map((p) => {
                    const share = processShare(p.completed, p.total);
                    return (
                      <TableRow key={p.key}>
                        <TableCell sx={{ fontWeight: 700 }}>{p.label}</TableCell>
                        <TableCell sx={{ ...overviewNumericSx, fontWeight: 700 }}>
                          {p.completed.toLocaleString('fa-IR')}
                          <Typography component="span" variant="caption" sx={{ display: 'block', color: '#64748B', fontWeight: 700 }}>
                            {p.completedLabel}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ ...overviewNumericSx, fontWeight: 700 }}>
                          {p.incomplete.toLocaleString('fa-IR')}
                          <Typography component="span" variant="caption" sx={{ display: 'block', color: '#64748B', fontWeight: 700 }}>
                            {p.incompleteLabel}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ minWidth: 132 }}>
                          {p.total > 0 ? (
                            <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
                              <Box
                                dir="ltr"
                                sx={{
                                  flex: 1,
                                  minWidth: 56,
                                  height: 8,
                                  borderRadius: 4,
                                  bgcolor: alpha('#3B82F6', 0.16),
                                  overflow: 'hidden',
                                }}
                              >
                                <Box
                                  sx={{
                                    width: `${share}%`,
                                    height: '100%',
                                    bgcolor: '#3B82F6',
                                    borderRadius: 4,
                                  }}
                                />
                              </Box>
                              <Typography
                                variant="caption"
                                fontWeight={800}
                                sx={{ minWidth: 32, flexShrink: 0, ...overviewNumericSx }}
                              >
                                {share.toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪
                              </Typography>
                            </Stack>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const target = analyticsReportKeyFromProcess(p.key);
                            const open = Boolean(target && access && analyticsGrant(access, target)?.enabled);
                            if (!open) return '—';
                            return (
                          <Button
                            size="small"
                            onClick={() => goProcess(p.key)}
                            sx={{ ...ACTION_BTN_SX, color: '#2563EB', fontWeight: 800 }}
                          >
                            جزئیات
                          </Button>
                            );
                          })()}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Box>
      </Box>

      {/* وضعیت ارسال نمرات به سیدا */}
      {(() => {
        const sida = data?.sidaGradeExport;
        const base = sida?.baseStudents ?? 0;
        const sent = sida?.sent ?? 0;
        const failed = sida?.failed ?? 0;
        const awaiting = sida?.awaiting ?? 0;
        const pctLabel = (n: number) =>
          (base > 0 ? (n / base) * 100 : 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
        return (
          <Paper elevation={0} sx={{ ...overviewCardSx, p: 2, mb: 2.5 }}>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.75, color: '#0F172A' }}>
              وضعیت ارسال نمرات به سیدا
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                gap: 1.75,
                alignItems: 'stretch',
              }}
            >
              <OverviewSidaStatTile
                title="ارسال‌شده به سیدا"
                value={sent}
                pctLabel={pctLabel(sent)}
                icon={CheckCircleOutlineIcon}
                iconColor="#16A34A"
              />
              <OverviewSidaStatTile
                title="ناموفق در سیدا"
                value={failed}
                pctLabel={pctLabel(failed)}
                icon={ErrorOutlineIcon}
                iconColor="#DC2626"
              />
              <OverviewSidaStatTile
                title="هنوز ارسال نشده"
                value={awaiting}
                pctLabel={pctLabel(awaiting)}
                icon={ScheduleOutlinedIcon}
                iconColor="#D97706"
              />
            </Box>
          </Paper>
        );
      })()}

      {/* ردیف ۲: توزیع دانش‌آموز و هنرآموز بر اساس رشته */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
          gap: 2.5,
          mb: 2.5,
          alignItems: 'stretch',
        }}
      >
        <Box sx={{ minWidth: 0, minHeight: { lg: 470 }, display: 'flex', flexDirection: 'column' }}>
          {majorExplore?.source === 'students' ? (
            <MajorExploreTable
              title="توزیع دانش‌آموزان بر اساس رشته"
              majorName={majorExplore.majorName}
              level={majorExplore.level}
              rows={studentExploreRows}
              valueHeader="تعداد دانش‌آموز"
              levelCounts={studentLevelCounts}
              onBack={exitMajorExplore}
              onSelectRow={onMajorExploreSelectRow}
              onLevelChange={onMajorExploreLevelChange}
            />
          ) : (
            <Paper
              elevation={0}
              sx={{ ...overviewCardSx, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0F172A', px: 2, pt: 1.75, pb: 1, flexShrink: 0 }}>
                توزیع دانش‌آموزان بر اساس رشته
              </Typography>
              <TableContainer sx={{ flex: 1, minHeight: 0 }}>
                <Table size="small" sx={overviewSoftTableSx}>
                  <TableHead>
                    <TableRow>
                      <TableCell>ردیف</TableCell>
                      <TableCell>رشته</TableCell>
                      <TableCell>کد رشته</TableCell>
                      <TableCell>تعداد دانش‌آموز</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {topMajors.map((m, idx) => (
                      <TableRow
                        key={m.key}
                        hover
                        onClick={() => enterMajorExplore('students', m.key, m.name)}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell sx={{ ...overviewNumericSx, fontWeight: 700, width: 52 }}>
                          {(idx + 1).toLocaleString('fa-IR')}
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, color: '#0F172A' }}>{m.name}</TableCell>
                        <TableCell sx={{ ...overviewNumericSx, fontWeight: 700, color: '#64748B' }}>
                          {m.code || '—'}
                        </TableCell>
                        <TableCell sx={{ ...overviewNumericSx, fontWeight: 800 }}>
                          {m.value.toLocaleString('fa-IR')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              {majorRows.length > 5 ? (
                <Button
                  size="small"
                  endIcon={<ChevronLeftIcon fontSize="small" />}
                  sx={{ my: 1.25, alignSelf: 'center', flexShrink: 0, ...ACTION_BTN_SX, color: '#2563EB', fontWeight: 800 }}
                  onClick={() => setMajorsOpen((v) => !v)}
                >
                  {majorsOpen ? 'نمایش کمتر' : 'مشاهده همه رشته‌ها'}
                </Button>
              ) : null}
            </Paper>
          )}
        </Box>

        <Box sx={{ minWidth: 0, minHeight: { lg: 470 }, display: 'flex', flexDirection: 'column' }}>
          {majorExplore?.source === 'teachers' ? (
            <MajorExploreTable
              title="توزیع هنرآموز بر اساس رشته"
              majorName={majorExplore.majorName}
              level={majorExplore.level}
              rows={teacherExploreRows}
              valueHeader="تعداد هنرآموز"
              levelCounts={teacherLevelCounts}
              onBack={exitMajorExplore}
              onSelectRow={onMajorExploreSelectRow}
              onLevelChange={onMajorExploreLevelChange}
            />
          ) : (
            <Paper
              elevation={0}
              sx={{ ...overviewCardSx, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0F172A', px: 2, pt: 1.75, pb: 1, flexShrink: 0 }}>
                توزیع هنرآموز بر اساس رشته
              </Typography>
              <TableContainer sx={{ flex: 1, minHeight: 0 }}>
                <Table size="small" sx={overviewSoftTableSx}>
                  <TableHead>
                    <TableRow>
                      <TableCell>ردیف</TableCell>
                      <TableCell>رشته</TableCell>
                      <TableCell>کد رشته</TableCell>
                      <TableCell>تعداد هنرآموز</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {topTeacherMajors.length ? (
                      topTeacherMajors.map((m, idx) => (
                        <TableRow
                          key={m.key}
                          hover
                          onClick={() => enterMajorExplore('teachers', m.key, m.name)}
                          sx={{ cursor: 'pointer' }}
                        >
                          <TableCell sx={{ ...overviewNumericSx, fontWeight: 700, width: 52 }}>
                            {(idx + 1).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, color: '#0F172A' }}>{m.name}</TableCell>
                          <TableCell sx={{ ...overviewNumericSx, fontWeight: 700, color: '#64748B' }}>
                            {m.code || '—'}
                          </TableCell>
                          <TableCell sx={{ ...overviewNumericSx, fontWeight: 800 }}>
                            {m.value.toLocaleString('fa-IR')}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} sx={{ color: '#94A3B8', textAlign: 'center !important' }}>
                          داده‌ای برای نمایش نیست
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              {teacherMajorRows.length > 5 ? (
                <Button
                  size="small"
                  endIcon={<ChevronLeftIcon fontSize="small" />}
                  sx={{ my: 1.25, alignSelf: 'center', flexShrink: 0, ...ACTION_BTN_SX, color: '#2563EB', fontWeight: 800 }}
                  onClick={() => setTeacherMajorsOpen((v) => !v)}
                >
                  {teacherMajorsOpen ? 'نمایش کمتر' : 'مشاهده همه رشته‌ها'}
                </Button>
              ) : null}
            </Paper>
          )}
        </Box>
      </Box>

      {/* ردیف ۳: گزارش عوامل آموزشی */}
      <Paper elevation={0} sx={{ ...overviewCardSx, overflow: 'visible', mb: 2.5 }}>
        <Box sx={{ px: 2, pt: 1.75, pb: 1.25 }}>
          <Typography variant="subtitle1" fontWeight={800}>
            گزارش عوامل آموزشی
          </Typography>
        </Box>
        <Box
          sx={{
            borderBottomLeftRadius: OVERVIEW_CARD_RADIUS,
            borderBottomRightRadius: OVERVIEW_CARD_RADIUS,
            overflow: 'hidden',
          }}
        >
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader sx={overviewClsfDetailTableSx}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 52, textAlign: 'center !important' }}>ردیف</TableCell>
                  <TableCell>رشته</TableCell>
                  <TableCell sx={{ width: 110 }}>کد رشته</TableCell>
                  {(
                    [
                      ['personnel', 'تعداد پرسنل'],
                      ['students', 'تعداد دانش‌آموز'],
                    ] as const
                  ).map(([key, label]) => (
                    <TableCell key={key} sortDirection={eduStaffSortKey === key ? eduStaffSortDir : false}>
                      <TableSortLabel
                        active={eduStaffSortKey === key}
                        direction={eduStaffSortKey === key ? eduStaffSortDir : 'asc'}
                        onClick={() => handleEduStaffSort(key)}
                        IconComponent={SwapVertIcon}
                        sx={overviewSortLabelSx(eduStaffSortKey === key, eduStaffSortDir)}
                      >
                        {label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {pagedEduStaffRows.length ? (
                  pagedEduStaffRows.map((r, idx) => (
                    <TableRow
                      key={r.key}
                      hover
                      selected={eduStaffSelectedMajor === r.key}
                      onClick={() => setEduStaffSelectedMajor((prev) => (prev === r.key ? '' : r.key))}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell sx={{ color: '#94A3B8', textAlign: 'center !important', ...overviewNumericSx }}>
                        {(eduStaffPage * eduStaffRowsPerPage + idx + 1).toLocaleString('fa-IR')}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{r.name}</TableCell>
                      <TableCell sx={{ ...overviewNumericSx, color: '#64748B', fontWeight: 700 }}>
                        {r.code || '—'}
                      </TableCell>
                      <TableCell sx={{ ...overviewNumericSx, fontWeight: 800 }}>
                        {r.personnel.toLocaleString('fa-IR')}
                      </TableCell>
                      <TableCell sx={{ ...overviewNumericSx, fontWeight: 800 }}>
                        {r.students.toLocaleString('fa-IR')}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} sx={{ color: '#94A3B8', textAlign: 'center !important', py: 4 }}>
                      موردی برای نمایش نیست
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <ClsfStyleTablePager
            total={eduStaffRows.length}
            page={eduStaffPage}
            pageSize={eduStaffRowsPerPage}
            pageSizes={[10, 20, 30, 50, 100]}
            onPageChange={setEduStaffPage}
            onPageSizeChange={(size) => {
              setEduStaffRowsPerPage(size);
              setEduStaffPage(0);
            }}
          />
        </Box>
      </Paper>

      {/* ردیف ۴: ترکیب جامعه — چهار دونات */}
      <Paper elevation={0} sx={{ ...overviewCardSx, p: 2, mb: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0F172A', mb: 1.75 }}>
          ترکیب جامعه آماری
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 1.75,
            alignItems: 'stretch',
          }}
        >
          <OverviewDonut
            title="نوع محل کارورزی"
            segments={orgDonut}
            onSelect={(key) => patchFilter({ orgType: filters.orgType === key ? '' : key })}
          />
          <OverviewDonut
            title="جنسیت"
            segments={genderDonut}
            onSelect={(key) => {
              if (key === 'unknown') return;
              patchFilter({ studentGender: filters.studentGender === key ? '' : key });
            }}
          />
          <OverviewDonut
            title="محل دوره"
            segments={locationDonut}
            onSelect={(key) => patchFilter({ locationScope: filters.locationScope === key ? '' : key })}
          />
          <OverviewDonut
            title="نوع دوره"
            segments={periodDonut}
            onSelect={(key) => patchFilter({ periodType: filters.periodType === key ? '' : key })}
          />
        </Box>
      </Paper>

      <Paper elevation={0} ref={detailsRef} sx={{ ...overviewCardSx, overflow: 'visible' }}>
        <Box sx={{ px: 2, pt: 1.75, pb: 1.25 }}>
          <SurveyStyleFilters
            start={
              <Typography variant="subtitle1" fontWeight={800}>
                گزارش پیشرفت کارورزی در هر سطح
              </Typography>
            }
            fields={detailFilterFields}
            onClearAll={() => {
              setDetailFilters(EMPTY_TABLE_FILTERS);
              setSelectedSchoolPath('');
              setDetailScope('province');
              setPage(0);
            }}
            endAction={
              <Button
                variant="contained"
                disableElevation
                startIcon={<ExcelIcon sx={{ fontSize: 18 }} />}
                onClick={downloadProgressExcel}
                disabled={
                  progressExcelLoading ||
                  (selectedSchoolPath ? schoolMajorLoading : !detailRows.length || loading)
                }
                sx={{
                  ...ACTION_BTN_SX,
                  bgcolor: '#E8F5E9',
                  color: '#15803D',
                  fontWeight: 800,
                  borderRadius: 2.5,
                  px: 1.75,
                  py: 1,
                  '&:hover': { bgcolor: '#DCFCE7' },
                  '&.Mui-disabled': { bgcolor: '#F1F5F9', color: '#94A3B8' },
                }}
              >
                {progressExcelLoading ? 'در حال آماده‌سازی…' : 'دریافت فایل اکسل'}
              </Button>
            }
          />
          {selectedSchoolPath && selectedSchoolSummary ? (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
              flexWrap="wrap"
              sx={{ mt: 1.25 }}
            >
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                <Button
                  size="small"
                  startIcon={<ChevronLeftIcon fontSize="small" sx={{ transform: 'scaleX(-1)' }} />}
                  onClick={backToSchoolList}
                  sx={{ ...ACTION_BTN_SX, color: '#2563EB', fontWeight: 800 }}
                >
                  بازگشت به مدارس
                </Button>
                <Typography variant="body2" fontWeight={800} sx={{ color: '#0F172A' }}>
                  {selectedSchoolSummary.schoolName}
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B' }}>
                  {[selectedSchoolSummary.provinceName, selectedSchoolSummary.regionName, selectedSchoolSummary.schoolGenderLabel]
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
              </Stack>
              <Typography variant="caption" fontWeight={800} sx={{ color: '#64748B', ...overviewNumericSx }}>
                {selectedSchoolSummary.majorCount.toLocaleString('fa-IR')} رشته
              </Typography>
            </Stack>
          ) : null}
          {selectedSchoolPath && schoolMajorLoading ? (
            <LinearProgress sx={{ mt: 1.25, borderRadius: 1 }} />
          ) : null}
          {schoolMajorErr ? (
            <Alert severity="warning" sx={{ mt: 1.25 }} onClose={() => setSchoolMajorErr(null)}>
              {schoolMajorErr}
            </Alert>
          ) : null}
        </Box>
        <Box
          sx={{
            borderBottomLeftRadius: OVERVIEW_CARD_RADIUS,
            borderBottomRightRadius: OVERVIEW_CARD_RADIUS,
            overflow: 'hidden',
          }}
        >
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader sx={overviewClsfDetailTableSx}>
              <TableHead>
                {selectedSchoolPath ? (
                  <TableRow>
                    <TableCell sx={{ width: 52, textAlign: 'center !important' }}>ردیف</TableCell>
                    {(
                      [
                        /* هویت */
                        ['provinceName', 'استان'],
                        ['regionName', 'منطقه'],
                        ['schoolName', 'مدرسه'],
                        ['schoolGenderLabel', 'جنسیت مدرسه'],
                        ['majorTitle', 'رشته'],
                        ['gradeLabel', 'پایه'],
                        /* ابعاد فیلتر */
                        ['periodTypeLabel', 'نوع دوره'],
                        ['locationScopeLabel', 'محل دوره'],
                        /* فرایند: ثبت محل → مجوز → کلاس‌بندی → نمره */
                        ['students', 'تعداد دانش‌آموز'],
                        ['placed', 'تعیین محل‌شده'],
                        ['permitted', 'مجوز صادرشده'],
                        ['classified', 'هنرجوی کلاس‌بندی‌شده'],
                        ['gradesRecorded', 'هنرجوی دارای نمره'],
                      ] as const
                    ).map(([key, label]) => (
                      <TableCell key={key} sortDirection={schoolMajorSortKey === key ? schoolMajorSortDir : false}>
                        <TableSortLabel
                          active={schoolMajorSortKey === key}
                          direction={schoolMajorSortKey === key ? schoolMajorSortDir : 'asc'}
                          onClick={() => handleSchoolMajorSort(key)}
                          IconComponent={SwapVertIcon}
                          sx={overviewSortLabelSx(schoolMajorSortKey === key, schoolMajorSortDir)}
                        >
                          {label}
                        </TableSortLabel>
                      </TableCell>
                    ))}
                  </TableRow>
                ) : (
                  <TableRow>
                    <TableCell sx={{ width: 52, textAlign: 'center !important' }}>ردیف</TableCell>
                    <TableCell>استان</TableCell>
                    <TableCell>منطقه</TableCell>
                    {detailScope === 'school' ? <TableCell>مدرسه</TableCell> : null}
                    {detailScope === 'school' ? <TableCell>جنسیت مدرسه</TableCell> : null}
                    <TableCell>پایه</TableCell>
                    <TableCell>نوع دوره</TableCell>
                    <TableCell>محل دوره</TableCell>
                    {(
                      [
                        /* فرایند: ثبت محل → مجوز → کلاس‌بندی → نمره (پروفایل) */
                        ['students', 'تعداد دانش‌آموز'],
                        ['placed', 'تعیین محل‌شده'],
                        ['permitsIssued', 'مجوز صادرشده'],
                        ['classified', 'کلاس‌بندی‌شده'],
                        ['gradesRecorded', 'پروفایل تأیید مدیر'],
                      ] as const
                    ).map(([key, label]) => (
                      <TableCell key={key} sortDirection={sortKey === key ? sortDir : false}>
                        <TableSortLabel
                          active={sortKey === key}
                          direction={sortKey === key ? sortDir : 'asc'}
                          onClick={() => handleDetailSort(key)}
                          IconComponent={SwapVertIcon}
                          sx={overviewSortLabelSx(sortKey === key, sortDir)}
                        >
                          {label}
                        </TableSortLabel>
                      </TableCell>
                    ))}
                    <TableCell sx={{ width: 148, textAlign: 'center !important', whiteSpace: 'nowrap' }}>
                      عملیات
                    </TableCell>
                  </TableRow>
                )}
              </TableHead>
              <TableBody>
                {selectedSchoolPath ? (
                  pagedProgressRows.length ? (
                    pagedProgressRows.map((r, idx) => (
                      <TableRow key={`${r.schoolPath}|${r.majorId}|${r.grade}|${idx}`}>
                        <TableCell sx={{ color: '#94A3B8', textAlign: 'center !important', ...overviewNumericSx }}>
                          {(page * rowsPerPage + idx + 1).toLocaleString('fa-IR')}
                        </TableCell>
                        <TableCell>{r.provinceName || '—'}</TableCell>
                        <TableCell>{r.regionName || '—'}</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{r.schoolName || '—'}</TableCell>
                        <TableCell>{r.schoolGenderLabel || '—'}</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{r.majorTitle || r.majorId || '—'}</TableCell>
                        <TableCell>{r.gradeLabel || progressDims.gradeLabel}</TableCell>
                        <TableCell>{r.periodTypeLabel || progressDims.periodTypeLabel}</TableCell>
                        <TableCell>{r.locationScopeLabel || progressDims.locationScopeLabel}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.students.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.placed.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.permitted.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.classified.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.gradesRecorded.toLocaleString('fa-IR')}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={14} sx={{ color: '#94A3B8', textAlign: 'center !important', py: 4 }}>
                        {schoolMajorLoading
                          ? 'در حال بارگذاری…'
                          : !schoolMajorTerritoryReady
                            ? 'برای دیدن رشته‌ها، استان یا منطقه را انتخاب کنید'
                            : 'رشته‌ای برای این مدرسه نیست'}
                      </TableCell>
                    </TableRow>
                  )
                ) : pagedRows.length ? (
                  pagedRows.map((r, idx) => {
                    const summary = schoolSummaryByPath.get(r.path);
                    const provinceName =
                      detailScope === 'province'
                        ? r.name
                        : summary?.provinceName || provinceNameForPath(r.parentPath || r.path) || '—';
                    const parentRegion = (detailSource?.detailTables.region || []).find(
                      (reg) =>
                        reg.path === r.parentPath ||
                        normalizeProvincePath(r.path).startsWith(`${normalizeProvincePath(reg.path)}o`),
                    );
                    const regionName =
                      detailScope === 'region'
                        ? r.name
                        : detailScope === 'school'
                          ? summary?.regionName ||
                            organTerritoryTitle(
                              parentRegion?.name || r.parentPath || '',
                              parentRegion?.path || r.parentPath || '',
                            ) ||
                            '—'
                          : '—';
                    return (
                      <TableRow key={r.id}>
                        <TableCell sx={{ color: '#94A3B8', textAlign: 'center !important', ...overviewNumericSx }}>
                          {(page * rowsPerPage + idx + 1).toLocaleString('fa-IR')}
                        </TableCell>
                        <TableCell sx={detailScope === 'province' ? { fontWeight: 700 } : undefined}>
                          {provinceName || '—'}
                        </TableCell>
                        <TableCell sx={detailScope === 'region' ? { fontWeight: 700 } : undefined}>
                          {regionName || '—'}
                        </TableCell>
                        {detailScope === 'school' ? (
                          <TableCell sx={{ fontWeight: 700 }}>{r.name}</TableCell>
                        ) : null}
                        {detailScope === 'school' ? (
                          <TableCell>{summary?.schoolGenderLabel || '—'}</TableCell>
                        ) : null}
                        <TableCell>{progressDims.gradeLabel}</TableCell>
                        <TableCell>{progressDims.periodTypeLabel}</TableCell>
                        <TableCell>{progressDims.locationScopeLabel}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.students.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.placed.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.permitsIssued.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.classified.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={overviewNumericSx}>{r.gradesRecorded.toLocaleString('fa-IR')}</TableCell>
                        <TableCell sx={{ textAlign: 'center !important', whiteSpace: 'nowrap' }}>
                          {(detailScope === 'province' && layer.allowsRegion) ||
                          (detailScope === 'region' && layer.allowsSchool) ? (
                            <Button
                              size="small"
                              endIcon={<ChevronLeftIcon fontSize="small" />}
                              sx={{
                                ...ACTION_BTN_SX,
                                color: '#2563EB',
                                fontWeight: 800,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                              }}
                              onClick={() => selectTerritory(r)}
                            >
                              {detailScope === 'province' ? 'مشاهده مناطق' : 'مشاهده مدارس'}
                            </Button>
                          ) : detailScope === 'school' && layer.allowsSchool ? (
                            <Button
                              size="small"
                              endIcon={<ChevronLeftIcon fontSize="small" />}
                              sx={{
                                ...ACTION_BTN_SX,
                                color: '#2563EB',
                                fontWeight: 800,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                              }}
                              onClick={() => openSchoolMajors(r.path)}
                            >
                              مشاهده رشته‌ها
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={14} sx={{ color: '#94A3B8', textAlign: 'center !important', py: 4 }}>
                      موردی برای نمایش نیست
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <ClsfStyleTablePager
            total={selectedSchoolPath ? sortedSchoolMajorRows.length : detailRows.length}
            page={page}
            pageSize={rowsPerPage}
            pageSizes={[10, 20, 30, 50, 100]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setRowsPerPage(size);
              setPage(0);
            }}
          />
        </Box>
      </Paper>
    </Box>
  );
}
