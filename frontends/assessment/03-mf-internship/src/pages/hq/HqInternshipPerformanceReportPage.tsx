import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import HowToRegOutlinedIcon from '@mui/icons-material/HowToRegOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import {
  ACADEMIC_YEAR_OPTIONS,
  LOCATION_SCOPES,
  PERIOD_LABELS,
  PERIOD_TYPES,
} from '../../constants';
import { IRAN_PROVINCE_ORG_UNITS } from '../../config/iranProvinceOrgUnits';
import { getOrganHierarchy } from '../../api/baseEntity';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { navigateHqAnalyticsReport, type HqAnalyticsReportKey } from './hqAnalyticsReportNav';
import { analyticsReportKeyFromProcess } from '../../api/hqAnalyticsAccess';
import { analyticsGrant, useAnalyticsReportGrant, useHqAnalyticsAccess } from './useHqAnalyticsAccess';
import {
  loadInternshipOverviewDashboard,
  type OverviewFilters,
  type OverviewProcessRow,
  type PerformanceCardKey,
} from './hqInternshipOverviewAdapter';
import { ACTION_BTN_SX, overviewCardSx, overviewNumericSx } from './hqInternshipOverviewUi';
import { SurveyStyleFilters, type SurveyFilterField } from './hqSurveyStyleFilters';

type TerritoryOption = { path: string; name: string };

/** فرزندان قلمرو — فقط parentPath؛ بدون جعل userLevel=hq */
async function loadOrganChildren(parentPath: string): Promise<TerritoryOption[]> {
  const data = await getOrganHierarchy(parentPath);
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .map((r) => ({
      path: String(r.path ?? '').trim(),
      name: String(r.name ?? r.path ?? '').trim(),
    }))
    .filter((r) => r.path)
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
}

const PROVINCE_OPTIONS = IRAN_PROVINCE_ORG_UNITS.filter((u) => u.path !== 'IR2O2O9').map((u) => ({
  path: u.path,
  name: u.name,
}));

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

/** رنگ یکسان همهٔ کارت‌ها — هم‌رنگ کلاس‌بندی */
const CARD_COLOR = '#0D9488';
const CARD_BG = '#F0FDFA';

/** ترتیب نمایش کارت‌ها = فرایند اصلی سامانه */
const PERFORMANCE_CARD_DEFS: Array<{ cardKey: PerformanceCardKey; label: string }> = [
  { cardKey: 'location', label: 'ثبت محل' },
  { cardKey: 'permit', label: 'مجوزها' },
  { cardKey: 'classification', label: 'کلاس‌بندی‌ها' },
  { cardKey: 'staff_educational', label: 'پرسنل آموزشی' },
  { cardKey: 'staff_admin', label: 'پرسنل اداری' },
  { cardKey: 'grade', label: 'ثبت نمرات (دانش‌آموز)' },
];

const PROCESS_VISUAL: Record<string, { icon: SvgIconComponent; color: string; bg: string }> = {
  'ثبت محل': { icon: GroupsOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
  مجوزها: { icon: DescriptionOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
  کلاس‌بندی‌ها: { icon: SchoolOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
  'پرسنل آموزشی': { icon: HowToRegOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
  'پرسنل اداری': { icon: ManageAccountsOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
  'ثبت نمرات (دانش‌آموز)': { icon: WorkspacePremiumOutlinedIcon, color: CARD_COLOR, bg: CARD_BG },
};

type CardSlotState = {
  loading: boolean;
  error: string | null;
  row: OverviewProcessRow | null;
};

/** توضیح ملاک هر کارت — زیر عنوان نمایش داده می‌شود */
const PROCESS_CRITERION: Record<string, string> = {
  'ثبت محل': 'بر اساس تعداد دانش‌آموز انتخاب‌واحدشده در سیدا',
  مجوزها: 'تعداد مجوز صادرشده نسبت به کل درخواست‌های مجوز',
  'کلاس‌بندی‌ها':
    'بر اساس مجوز صادرشده (هر مجوز یک‌بار، حتی اگر چند کلاس داشته باشد). تعداد کل کلاس‌ها در گزارش جامع/تخصصی جدا و متفاوت است',
  'پرسنل آموزشی': 'تعداد مربیان ناظر تخصیص‌یافته به کلاس',
  'پرسنل اداری': 'پروفایل تخصیص اداری (مدرسه × سال)؛ قفل/تأیید نسبت به کل پروفایل‌ها',
  'ثبت نمرات (دانش‌آموز)':
    'هنرجوی دارای نمره قبول/مردود روی پایهٔ انتخاب‌واحد سیدا. جدول مدرسه×رشته هم همین تعریف قبول/مردود را دارد؛ گزارش جامع/تخصصی برای گردش‌کار واحد پروفایل کلاس (تأیید مدیر) دارند',
};

function processShare(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, (100 * completed) / total));
}

function goProcess(report: Exclude<HqAnalyticsReportKey, 'overview' | 'performance'>) {
  navigateHqAnalyticsReport(report);
}

function formatFa(n: number): string {
  return n.toLocaleString('fa-IR');
}

function MetricDivider() {
  return (
    <Box
      aria-hidden
      sx={{
        width: '1px',
        alignSelf: 'stretch',
        bgcolor: '#E2E8F0',
        my: 0.5,
        flexShrink: 0,
      }}
    />
  );
}

function PerformanceCardSkeleton({ label }: { label: string }) {
  const visual = PROCESS_VISUAL[label] || {
    icon: SchoolOutlinedIcon,
    color: CARD_COLOR,
    bg: CARD_BG,
  };
  const Icon = visual.icon;
  const criterion = PROCESS_CRITERION[label] || '';

  return (
    <Paper
      elevation={0}
      sx={{
        ...overviewCardSx,
        p: { xs: 1.5, sm: 2 },
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Stack direction="row" alignItems="flex-start" gap={1.25}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            bgcolor: visual.bg,
            color: visual.color,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 22 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, fontSize: 15, color: '#0F172A', lineHeight: 1.35 }}>
            {label}
          </Typography>
          {criterion ? (
            <Typography sx={{ mt: 0.35, fontSize: 12, fontWeight: 600, color: '#64748B', lineHeight: 1.55 }}>
              {criterion}
            </Typography>
          ) : null}
        </Box>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          columnGap: 1,
          alignItems: 'center',
        }}
      >
        {[0, 1, 2].map((i) => (
          <Box key={i} sx={{ textAlign: 'center', px: 0.5 }}>
            <Skeleton variant="text" width="60%" sx={{ mx: 'auto', mb: 0.5 }} />
            <Skeleton variant="rounded" height={28} width="70%" sx={{ mx: 'auto' }} />
          </Box>
        ))}
      </Box>
      <Box>
        <Skeleton variant="text" width="40%" sx={{ mb: 0.75 }} />
        <Skeleton variant="rounded" height={6} sx={{ borderRadius: 999 }} />
      </Box>
      <Skeleton variant="rounded" height={36} sx={{ mt: 'auto', borderRadius: 2 }} />
    </Paper>
  );
}

function PerformanceCard({ row, detailsEnabled }: { row: OverviewProcessRow; detailsEnabled: boolean }) {
  const share = processShare(row.completed, row.total);
  const visual = PROCESS_VISUAL[row.label] || {
    icon: SchoolOutlinedIcon,
    color: CARD_COLOR,
    bg: CARD_BG,
  };
  const Icon = visual.icon;
  const criterion = PROCESS_CRITERION[row.label] || '';

  return (
    <Paper
      elevation={0}
      sx={{
        ...overviewCardSx,
        p: { xs: 1.5, sm: 2 },
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Stack direction="row" alignItems="flex-start" gap={1.25}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            bgcolor: visual.bg,
            color: visual.color,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 22 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, fontSize: 15, color: '#0F172A', lineHeight: 1.35 }}>
            {row.label}
          </Typography>
          {criterion ? (
            <Typography sx={{ mt: 0.35, fontSize: 12, fontWeight: 600, color: '#64748B', lineHeight: 1.55 }}>
              {criterion}
            </Typography>
          ) : null}
        </Box>
      </Stack>

      {/* کل | انجام‌شده | مانده — minmax(0) + فونت واکنش‌گرا تا عدد از کارت بیرون نزند */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1fr)',
          alignItems: 'center',
          columnGap: { xs: 0.5, sm: 0.75, md: 1 },
          minWidth: 0,
          width: '100%',
        }}
      >
        <Box sx={{ textAlign: 'center', minWidth: 0, overflow: 'hidden', px: 0.25 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#94A3B8', mb: 0.5, lineHeight: 1.2 }}>
            عدد کل
          </Typography>
          <Typography
            sx={{
              fontWeight: 900,
              fontSize: { xs: 16, sm: 18, md: 22, lg: 26 },
              color: '#0F172A',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              ...overviewNumericSx,
            }}
          >
            {formatFa(row.total)}
          </Typography>
        </Box>
        <MetricDivider />
        <Box sx={{ textAlign: 'center', minWidth: 0, overflow: 'hidden', px: 0.25 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, color: visual.color, mb: 0.5, lineHeight: 1.2 }}>
            انجام‌شده
          </Typography>
          <Typography
            sx={{
              fontWeight: 900,
              fontSize: { xs: 16, sm: 18, md: 22, lg: 26 },
              color: visual.color,
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              ...overviewNumericSx,
            }}
          >
            {formatFa(row.completed)}
          </Typography>
        </Box>
        <MetricDivider />
        <Box sx={{ textAlign: 'center', minWidth: 0, overflow: 'hidden', px: 0.25 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#C2410C', mb: 0.5, lineHeight: 1.2 }}>
            مانده
          </Typography>
          <Typography
            sx={{
              fontWeight: 900,
              fontSize: { xs: 16, sm: 18, md: 22, lg: 26 },
              color: '#C2410C',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              ...overviewNumericSx,
            }}
          >
            {formatFa(row.incomplete)}
          </Typography>
        </Box>
      </Box>

      <Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.75 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#64748B', lineHeight: 1.2 }}>
            پیشرفت انجام‌شده
          </Typography>
          <Typography sx={{ fontSize: 12, fontWeight: 900, color: visual.color, lineHeight: 1.2, ...overviewNumericSx }}>
            {row.total > 0 ? `${formatFa(Math.round(share))}٪ از کل` : '—'}
          </Typography>
        </Stack>
        <Box
          sx={{
            height: 6,
            borderRadius: 999,
            bgcolor: '#E2E8F0',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'row-reverse',
          }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${share}%`,
              maxWidth: '100%',
              bgcolor: visual.color,
              transition: 'width 0.35s ease',
            }}
          />
        </Box>
      </Box>

      {detailsEnabled ? (
      <Button
        size="small"
        fullWidth
        endIcon={<ChevronLeftIcon sx={{ fontSize: 16 }} />}
        onClick={() => goProcess(row.key)}
        sx={{
          ...ACTION_BTN_SX,
          mt: 'auto',
          color: visual.color,
          bgcolor: visual.bg,
          fontWeight: 800,
          borderRadius: 2,
          py: 0.85,
          '&:hover': { bgcolor: alpha(visual.color, 0.14) },
          '& .MuiButton-endIcon': { mr: 0, ml: 0.5 },
        }}
      >
        جزئیات
      </Button>
      ) : null}
    </Paper>
  );
}

function emptyCardSlots(): Record<PerformanceCardKey, CardSlotState> {
  return Object.fromEntries(
    PERFORMANCE_CARD_DEFS.map((d) => [d.cardKey, { loading: true, error: null, row: null }]),
  ) as Record<PerformanceCardKey, CardSlotState>;
}

export function HqInternshipPerformanceReportPage() {
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-analytics');
  const access = useHqAnalyticsAccess();
  const layer = useAnalyticsReportGrant('performance');
  const [filters, setFilters] = useState<OverviewFilters>(EMPTY_FILTERS);
  const [cardSlots, setCardSlots] = useState<Record<PerformanceCardKey, CardSlotState>>(emptyCardSlots);
  const [notes, setNotes] = useState<string[]>([]);
  const [regionOptions, setRegionOptions] = useState<TerritoryOption[]>([]);
  const [schoolOptions, setSchoolOptions] = useState<TerritoryOption[]>([]);
  const loadSeqRef = useRef(0);

  const anyLoading = PERFORMANCE_CARD_DEFS.some((d) => cardSlots[d.cardKey].loading);
  const allFailed =
    !anyLoading && PERFORMANCE_CARD_DEFS.every((d) => Boolean(cardSlots[d.cardKey].error));
  const globalErr = allFailed
    ? PERFORMANCE_CARD_DEFS.map((d) => cardSlots[d.cardKey].error).find(Boolean) ||
      'بارگذاری گزارش عملکردی انجام نشد'
    : null;

  const patchFilter = useCallback((patch: Partial<OverviewFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
    setRegionOptions([]);
    setSchoolOptions([]);
  }, []);

  const regionName = useMemo(
    () => regionOptions.find((r) => r.path === filters.regionPath)?.name || filters.regionPath,
    [regionOptions, filters.regionPath],
  );
  const schoolName = useMemo(
    () => schoolOptions.find((s) => s.path === filters.schoolKey)?.name || filters.schoolKey,
    [schoolOptions, filters.schoolKey],
  );

  const regionSelectOptions = useMemo(() => {
    if (filters.regionPath && !regionOptions.some((r) => r.path === filters.regionPath)) {
      return [...regionOptions, { path: filters.regionPath, name: regionName || filters.regionPath }];
    }
    return regionOptions;
  }, [filters.regionPath, regionOptions, regionName]);

  const schoolSelectOptions = useMemo(() => {
    if (filters.schoolKey && !schoolOptions.some((s) => s.path === filters.schoolKey)) {
      return [...schoolOptions, { path: filters.schoolKey, name: schoolName || filters.schoolKey }];
    }
    return schoolOptions;
  }, [filters.schoolKey, schoolOptions, schoolName]);

  const filterFields = useMemo((): SurveyFilterField[] => {
    const provinceName =
      PROVINCE_OPTIONS.find((p) => p.path === filters.provincePath)?.name || filters.provincePath;
    return [
      {
        key: 'provincePath',
        label: 'استان',
        value: filters.provincePath,
        display: provinceName,
        emptyLabel: 'کل کشور',
        options: PROVINCE_OPTIONS.map((o) => ({ value: o.path, label: o.name })),
        onChange: (v) => {
          setRegionOptions([]);
          setSchoolOptions([]);
          patchFilter({ provincePath: v, regionPath: '', schoolKey: '' });
        },
        onClear: () => {
          setRegionOptions([]);
          setSchoolOptions([]);
          patchFilter({ provincePath: '', regionPath: '', schoolKey: '' });
        },
      },
      ...(layer.allowsRegion
        ? [
            {
              key: 'regionPath',
              label: 'منطقه',
              value: filters.regionPath,
              display: regionName,
              emptyLabel: filters.provincePath
                ? 'همه مناطق — جستجو یا از لیست انتخاب کنید'
                : 'ابتدا استان را انتخاب کنید',
              disabled: !filters.provincePath,
              searchable: true,
              options: regionSelectOptions.map((o) => ({ value: o.path, label: o.name })),
              onChange: (v: string) => {
                setSchoolOptions([]);
                patchFilter({ regionPath: v, schoolKey: '' });
              },
              onClear: () => {
                setSchoolOptions([]);
                patchFilter({ regionPath: '', schoolKey: '' });
              },
            },
          ]
        : []),
      ...(layer.allowsSchool
        ? [
            {
              key: 'schoolKey',
              label: 'مدرسه',
              value: filters.schoolKey,
              display: schoolName,
              emptyLabel: filters.regionPath ? 'همه مدارس — جستجو یا از لیست انتخاب کنید' : 'ابتدا منطقه را انتخاب کنید',
              disabled: !filters.regionPath,
              searchable: true,
              options: schoolSelectOptions.map((o) => ({ value: o.path, label: o.name })),
              onChange: (v: string) => patchFilter({ schoolKey: v }),
              onClear: () => patchFilter({ schoolKey: '' }),
            },
          ]
        : []),
      {
        key: 'academicYear',
        label: 'سال تحصیلی',
        value: filters.academicYear,
        display:
          ACADEMIC_YEAR_OPTIONS.find((o) => o.value === filters.academicYear)?.label || filters.academicYear,
        emptyLabel: 'همه سال‌ها',
        options: ACADEMIC_YEAR_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
        onChange: (v) => patchFilter({ academicYear: v }),
        onClear: () => patchFilter({ academicYear: '' }),
      },
      {
        key: 'periodType',
        label: 'نوع دوره',
        value: filters.periodType,
        display:
          PERIOD_TYPES.find((o) => o.value === filters.periodType)?.label ||
          PERIOD_LABELS[filters.periodType] ||
          filters.periodType,
        emptyLabel: 'همه دوره‌ها',
        options: PERIOD_TYPES.map((o) => ({ value: o.value, label: o.label })),
        onChange: (v) => patchFilter({ periodType: v }),
        onClear: () => patchFilter({ periodType: '' }),
      },
      {
        key: 'locationScope',
        label: 'محل دوره',
        value: filters.locationScope,
        display:
          LOCATION_SCOPES.find((o) => o.value === filters.locationScope)?.label || filters.locationScope,
        emptyLabel: 'همه محل‌ها',
        options: LOCATION_SCOPES.map((o) => ({
          value: o.value,
          label: o.value === 'inside_school' ? 'داخل' : o.value === 'outside_school' ? 'خارج' : o.label,
        })),
        onChange: (v) => patchFilter({ locationScope: v }),
        onClear: () => patchFilter({ locationScope: '' }),
      },
    ];
  }, [
    filters,
    patchFilter,
    regionName,
    schoolName,
    regionSelectOptions,
    schoolSelectOptions,
    layer.allowsRegion,
    layer.allowsSchool,
  ]);

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setCardSlots(emptyCardSlots());
    setNotes([]);

    const noteBag = new Set<string>();
    await Promise.all(
      PERFORMANCE_CARD_DEFS.map(async ({ cardKey, label }) => {
        try {
          const data = await loadInternshipOverviewDashboard(filters, {
            mode: 'performance',
            performanceCard: cardKey,
            timeoutMs: 120_000,
          });
          if (seq !== loadSeqRef.current) return;
          // فقط ردیف هم‌برچسب — اگر بک‌اند قدیمی همهٔ کارت‌ها را برگرداند، [0] همه را «ثبت محل» می‌کرد
          const row =
            data.performanceProcesses.find((r) => r.label === label) ??
            (data.performanceProcesses.length === 1 ? data.performanceProcesses[0] : null);
          setCardSlots((prev) => ({
            ...prev,
            [cardKey]: {
              loading: false,
              error: row ? null : 'پاسخ سرور با این کارت هم‌خوان نیست (نسخهٔ API را یکجا دیپلوی کنید)',
              row,
            },
          }));
          for (const n of data.notes || []) {
            if (n && !noteBag.has(n)) {
              noteBag.add(n);
              setNotes((cur) => (cur.includes(n) ? cur : [...cur, n]));
            }
          }
        } catch (e) {
          if (seq !== loadSeqRef.current) return;
          setCardSlots((prev) => ({
            ...prev,
            [cardKey]: {
              loading: false,
              error: e instanceof Error ? e.message : 'بارگذاری این کارت انجام نشد',
              row: null,
            },
          }));
        }
      }),
    );
  }, [filters]);

  // debounce فیلترها — از طوفان درخواست هنگام تغییر سریع جلوگیری می‌کند
  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 350);
    return () => window.clearTimeout(t);
  }, [load]);

  // گزینه‌های منطقه/مدرسه از hierarchy سبک base-entity (نه از گزارش سنگین)
  useEffect(() => {
    let cancelled = false;
    if (!layer.allowsRegion || !filters.provincePath) {
      setRegionOptions([]);
      setSchoolOptions([]);
      return undefined;
    }
    void (async () => {
      try {
        const regions = await loadOrganChildren(filters.provincePath);
        if (!cancelled) setRegionOptions(regions);
      } catch {
        if (!cancelled) setRegionOptions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters.provincePath, layer.allowsRegion]);

  useEffect(() => {
    let cancelled = false;
    if (!layer.allowsSchool || !filters.regionPath) {
      setSchoolOptions([]);
      return undefined;
    }
    void (async () => {
      try {
        const schools = await loadOrganChildren(filters.regionPath);
        if (!cancelled) setSchoolOptions(schools);
      } catch {
        if (!cancelled) setSchoolOptions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters.regionPath, layer.allowsSchool]);

  if (!territoryAccess.canView) {
    return (
      <Box dir="rtl" sx={{ p: 3 }}>
        <Alert severity="warning">دسترسی به گزارش تحلیلی برای نقش فعال شما فعال نیست.</Alert>
      </Box>
    );
  }

  return (
    <Box dir="rtl" sx={{ p: { xs: 1.5, md: 2 }, bgcolor: 'transparent' }}>
      {anyLoading ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          هر کارت به‌محض آماده‌شدن نمایش داده می‌شود… محدود کردن به استان یا منطقه معمولاً سریع‌تر است.
        </Alert>
      ) : null}
      {globalErr ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {globalErr}
        </Alert>
      ) : null}

      <Box sx={{ mb: 2 }}>
        <SurveyStyleFilters
          start={
            <Box>
              <Typography sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 900, color: '#0F172A', lineHeight: 1.3 }}>
                گزارش عملکردی
              </Typography>
              <Typography variant="body2" sx={{ color: '#64748B', mt: 0.4, fontWeight: 600, lineHeight: 1.7 }}>
                قابل فیلتر بر اساس استان
                {layer.allowsRegion ? ' و منطقه' : ''}
                {layer.allowsSchool ? ' و مدرسه' : ''}
                {' '}
                · نمرات بر اساس دانش‌آموز · پرسنل اساین‌شده به کلاس
              </Typography>
            </Box>
          }
          fields={filterFields}
          onClearAll={clearFilters}
        />
      </Box>

      {notes.length ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {notes.join(' ')}
        </Alert>
      ) : null}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(3, minmax(0, 1fr))',
          },
          gap: 1.75,
          alignItems: 'stretch',
        }}
      >
        {PERFORMANCE_CARD_DEFS.map(({ cardKey, label }) => {
          const slot = cardSlots[cardKey];
          if (slot.loading) {
            return <PerformanceCardSkeleton key={cardKey} label={label} />;
          }
          if (slot.error || !slot.row) {
            return (
              <Paper
                key={cardKey}
                elevation={0}
                sx={{
                  ...overviewCardSx,
                  p: 2,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                }}
              >
                <Typography sx={{ fontWeight: 900, fontSize: 15, color: '#0F172A' }}>{label}</Typography>
                <Alert severity="warning" variant="outlined" sx={{ mt: 0.5 }}>
                  {slot.error || 'داده‌ای برای این کارت نیست'}
                </Alert>
              </Paper>
            );
          }
          return (
            <PerformanceCard
              key={cardKey}
              row={slot.row}
              detailsEnabled={Boolean(
                analyticsReportKeyFromProcess(slot.row.key) &&
                  access &&
                  analyticsGrant(access, analyticsReportKeyFromProcess(slot.row.key)!)?.enabled,
              )}
            />
          );
        })}
      </Box>
    </Box>
  );
}
