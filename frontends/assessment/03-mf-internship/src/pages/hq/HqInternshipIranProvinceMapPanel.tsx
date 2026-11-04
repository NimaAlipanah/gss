import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme, type Theme } from '@mui/material/styles';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { geoCentroid } from 'd3-geo';
import { ComposableMap, Geographies, Geography, ZoomableGroup } from 'react-simple-maps';
import type { HqInternshipProvinceMapMetricRow } from '../../api/hqAnalytics';
import { OrganUnitCodeCaption, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import {
  buildProvinceMetricLookups,
  canonicalGeoName,
  lookupMetricRowForGeo,
  normalizeProvinceLabel,
  stripLeadingOstan,
} from '../../utils/hqIranProvinceMapMatch';
import { iranMacroBaseFillForGadm, provinceFaFromGadmName } from './hqIranMapMacroZones';
import { hqWorkflowHeaderOutlinedFieldSx, hqWorkflowSectionHeaderRowSx } from './hqWorkflowUiStyles';
import iranProvincesGadm from '../../assets/maps/iran-provinces-gadm41.json';

const IRAN_PROVINCES_GEOGRAPHY = iranProvincesGadm as object;

type CompoundSubAdmin = {
  id: string;
  label: string;
  match: (row: HqInternshipProvinceMapMetricRow) => boolean;
};

type CompoundProvince = {
  geoFa: string;
  subAdmins: CompoundSubAdmin[];
};

const COMPOUND_PROVINCES: CompoundProvince[] = [
  {
    geoFa: 'تهران',
    subAdmins: [
      {
        id: 'capital',
        label: 'شهر تهران',
        match: (r) => {
          const p = r.provincePath || '';
          if (/O2O8$/.test(p)) return true;
          const n = r.provinceName ? normalizeProvinceLabel(r.provinceName) : '';
          if (!n) return false;
          if (/شهرستان[‌ ]?های/.test(n)) return false;
          const short = stripLeadingOstan(n);
          return short === 'تهران' || /شهر\s*تهران/.test(n);
        },
      },
      {
        id: 'counties',
        label: 'شهرستان‌های تهران',
        match: (r) => {
          const p = r.provincePath || '';
          if (/O2O9$/.test(p)) return true;
          const n = r.provinceName ? normalizeProvinceLabel(r.provinceName) : '';
          return !!n && /شهرستان[‌ ]?های/.test(n) && /تهران/.test(n);
        },
      },
    ],
  },
];

function findCompoundForGeo(geoNameFa: string): CompoundProvince | undefined {
  const canon = canonicalGeoName(geoNameFa);
  return COMPOUND_PROVINCES.find((c) => canonicalGeoName(c.geoFa) === canon);
}

function mergeMetricRows(
  rows: HqInternshipProvinceMapMetricRow[],
  primary: HqInternshipProvinceMapMetricRow,
  displayName: string,
): HqInternshipProvinceMapMetricRow {
  const acc: HqInternshipProvinceMapMetricRow = {
    provincePath: primary.provincePath,
    provinceName: displayName,
    provinceLocalId: primary.provinceLocalId ?? null,
    permitRequests: 0,
    issued: 0,
    rejected: 0,
    inWorkflow: 0,
    managerPending: 0,
    grade11: 0,
    grade11Issued: 0,
    grade11Rejected: 0,
    grade12: 0,
    grade12Issued: 0,
    grade12Rejected: 0,
  };
  for (const r of rows) {
    acc.permitRequests += r.permitRequests;
    acc.issued += r.issued;
    acc.rejected += r.rejected;
    acc.inWorkflow += r.inWorkflow;
    acc.managerPending += r.managerPending;
    acc.grade11 += r.grade11;
    acc.grade11Issued += r.grade11Issued;
    acc.grade11Rejected += r.grade11Rejected;
    acc.grade12 += r.grade12;
    acc.grade12Issued += r.grade12Issued;
    acc.grade12Rejected += r.grade12Rejected;
  }
  return acc;
}

type CompoundMetricEntry = HqInternshipProvinceMapMetricRow & {
  compound?: {
    geoFa: string;
    subAdmins: Array<{ id: string; label: string; row: HqInternshipProvinceMapMetricRow }>;
  };
};

function lookupCompoundEntry(
  geoNameFa: string,
  metrics: HqInternshipProvinceMapMetricRow[],
): CompoundMetricEntry | undefined {
  const cfg = findCompoundForGeo(geoNameFa);
  if (!cfg) return undefined;
  const subRows: Array<{ id: string; label: string; row: HqInternshipProvinceMapMetricRow }> = [];
  for (const sa of cfg.subAdmins) {
    const row = metrics.find(sa.match);
    if (row) subRows.push({ id: sa.id, label: sa.label, row });
  }
  if (subRows.length === 0) return undefined;
  if (subRows.length === 1) return subRows[0].row;
  return {
    ...mergeMetricRows(
      subRows.map((s) => s.row),
      subRows[0].row,
      cfg.geoFa,
    ),
    compound: { geoFa: cfg.geoFa, subAdmins: subRows },
  };
}

function lookupMetricEntry(
  geoNameFa: string,
  lookups: ReturnType<typeof buildProvinceMetricLookups>,
  metrics: HqInternshipProvinceMapMetricRow[],
): CompoundMetricEntry | undefined {
  const compound = lookupCompoundEntry(geoNameFa, metrics);
  if (compound) return compound;
  return lookupMetricRowForGeo(geoNameFa, lookups, metrics);
}

type HeatMode = 'submitted' | 'issued' | 'rejected' | 'grade11' | 'grade12';

function heatValue(row: HqInternshipProvinceMapMetricRow | undefined, mode: HeatMode): number {
  if (!row) return 0;
  if (mode === 'issued') return row.issued;
  if (mode === 'rejected') return row.rejected;
  if (mode === 'grade11') return row.grade11;
  if (mode === 'grade12') return row.grade12;
  return row.permitRequests;
}

type HeatBucket = 0 | 1 | 2 | 3 | 4 | 5;

interface HeatScale {
  thresholds: number[];
  minNonZero: number;
  max: number;
  hasData: boolean;
  bucketFor: (v: number) => HeatBucket;
}

function buildHeatScale(values: number[]): HeatScale {
  const positive = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const max = values.reduce((m, v) => (Number.isFinite(v) && v > m ? v : m), 0);

  if (positive.length === 0) {
    return {
      thresholds: [0, 0, 0, 0],
      minNonZero: 0,
      max,
      hasData: false,
      bucketFor: () => 0,
    };
  }

  const N = positive.length;
  const idxAt = (p: number) => Math.min(N - 1, Math.max(0, Math.floor(p * N)));
  const t1 = positive[idxAt(0.2)];
  const t2 = positive[idxAt(0.4)];
  const t3 = positive[idxAt(0.6)];
  const t4 = positive[idxAt(0.8)];

  const bucketFor = (v: number): HeatBucket => {
    if (!Number.isFinite(v) || v <= 0) return 0;
    if (v <= t1) return 1;
    if (v <= t2) return 2;
    if (v <= t3) return 3;
    if (v <= t4) return 4;
    return 5;
  };

  return { thresholds: [t1, t2, t3, t4], minNonZero: positive[0], max, hasData: true, bucketFor };
}

function heatBucketColor(theme: Theme, bucket: HeatBucket): string {
  const isDark = theme.palette.mode === 'dark';
  if (isDark) {
    switch (bucket) {
      case 0: return '#2c3441';
      case 1: return '#1b3a5e';
      case 2: return '#1f5fa6';
      case 3: return '#3987e0';
      case 4: return '#79b4f0';
      case 5: return '#bcd9f7';
    }
  }
  switch (bucket) {
    case 0: return '#e9eef3';
    case 1: return '#cfe2f4';
    case 2: return '#90c0ea';
    case 3: return '#4f9bdc';
    case 4: return '#1e6db8';
    case 5: return '#0d3f7d';
  }
}

function fillForHeatBucket(theme: Theme, macroBase: string, bucket: HeatBucket): string {
  const heat = heatBucketColor(theme, bucket);
  if (bucket === 0) {
    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'color-mix(in srgb, red 50%, blue)')) {
      return `color-mix(in srgb, ${macroBase} 35%, ${heat})`;
    }
    return heat;
  }
  const keepMacroPct = [22, 16, 11, 7, 4][bucket - 1];
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'color-mix(in srgb, red 50%, blue)')) {
    return `color-mix(in srgb, ${macroBase} ${keepMacroPct}%, ${heat})`;
  }
  return heat;
}

function formatHeatValue(v: number): string {
  if (!Number.isFinite(v)) return '–';
  return v.toLocaleString('fa-IR');
}

const HEAT_MODE_TITLE_FA_PERMIT: Record<HeatMode, string> = {
  submitted: 'درخواست‌های ارسال‌شده',
  issued: 'مجوزهای صادرشده',
  rejected: 'رد شده',
  grade11: 'پایه یازدهم',
  grade12: 'پایه دوازدهم',
};

const HEAT_MODE_TITLE_FA_LOCATION: Record<HeatMode, string> = {
  submitted: 'درخواست‌های ثبت محل',
  issued: 'تأیید شده',
  rejected: 'رد شده',
  grade11: 'پایه یازدهم',
  grade12: 'پایه دوازدهم',
};

const HEAT_MODE_TITLE_FA_CLASSIFICATION: Record<HeatMode, string> = {
  submitted: 'کل کلاس‌ها',
  issued: 'تکمیل‌شده',
  rejected: 'رد شده',
  grade11: 'پایه یازدهم',
  grade12: 'پایه دوازدهم',
};

const HEAT_MODE_TITLE_FA_STAFF_ASSIGNMENT: Record<HeatMode, string> = {
  submitted: 'پروفایل‌ها',
  issued: 'تأیید / قفل‌شده',
  rejected: 'رد شده',
  grade11: 'پایه یازدهم',
  grade12: 'پایه دوازدهم',
};

const HEAT_MODE_TITLE_FA_GRADE_CERTIFICATE: Record<HeatMode, string> = {
  submitted: 'پروفایل کلاس',
  issued: 'تأیید مدیر',
  rejected: 'رد شده',
  grade11: 'پایه یازدهم',
  grade12: 'پایه دوازدهم',
};

export type HqIranMapReportKind =
  | 'permit'
  | 'location'
  | 'classification'
  | 'staff_assignment'
  | 'grade_certificate';

function heatModeTitles(reportKind: HqIranMapReportKind): Record<HeatMode, string> {
  if (reportKind === 'location') return HEAT_MODE_TITLE_FA_LOCATION;
  if (reportKind === 'classification') return HEAT_MODE_TITLE_FA_CLASSIFICATION;
  if (reportKind === 'staff_assignment') return HEAT_MODE_TITLE_FA_STAFF_ASSIGNMENT;
  if (reportKind === 'grade_certificate') return HEAT_MODE_TITLE_FA_GRADE_CERTIFICATE;
  return HEAT_MODE_TITLE_FA_PERMIT;
}

function hideRejectedHeatMode(reportKind: HqIranMapReportKind): boolean {
  return reportKind !== 'permit';
}

type ProcessDetailLabels = {
  total: string;
  primary: string;
  secondary: string;
  quaternary: string;
  primaryHint?: string;
  secondaryHint?: string;
  quaternaryHint?: string;
  gradePrimaryHint: (issued: number, rejected: number) => string;
};

function processDetailLabels(reportKind: HqIranMapReportKind): ProcessDetailLabels | null {
  if (reportKind === 'classification') {
    return {
      total: 'کل کلاس‌ها',
      primary: 'تکمیل‌شده',
      secondary: 'در جریان',
      quaternary: 'پیش‌نویس / انتظار',
      primaryHint: 'نسبت به کل کلاس‌ها',
      secondaryHint: 'نسبت به کل کلاس‌ها',
      quaternaryHint: 'نسبت به کل کلاس‌ها',
      gradePrimaryHint: (issued) => `تکمیل: ${issued.toLocaleString('fa-IR')}`,
    };
  }
  if (reportKind === 'staff_assignment') {
    return {
      total: 'پروفایل‌ها',
      primary: 'تأیید / قفل‌شده',
      secondary: 'در گردش کار',
      quaternary: 'کارتابل منطقه',
      primaryHint: 'نسبت به پروفایل‌ها',
      secondaryHint: 'نسبت به پروفایل‌ها',
      quaternaryHint: 'نسبت به پروفایل‌ها',
      gradePrimaryHint: (issued) => `تأیید: ${issued.toLocaleString('fa-IR')}`,
    };
  }
  if (reportKind === 'grade_certificate') {
    return {
      total: 'پروفایل کلاس',
      primary: 'تأیید مدیر',
      secondary: 'در جریان ثبت نمره',
      quaternary: 'کارتابل مدیر',
      primaryHint: 'نسبت به پروفایل‌ها',
      secondaryHint: 'نسبت به پروفایل‌ها',
      quaternaryHint: 'نسبت به پروفایل‌ها',
      gradePrimaryHint: (issued) => `تأیید: ${issued.toLocaleString('fa-IR')}`,
    };
  }
  return null;
}

function HeatLegend({ scale, mode, reportKind }: { scale: HeatScale; mode: HeatMode; reportKind: HqIranMapReportKind }) {
  const theme = useTheme();
  const modeTitles = heatModeTitles(reportKind);
  if (!scale.hasData) {
    return (
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 0.5 }}>
        <Box sx={{ width: 16, height: 16, borderRadius: 0.5, bgcolor: heatBucketColor(theme, 0), border: '1px solid', borderColor: 'divider' }} />
        <Typography variant="caption" color="text.secondary">
          هنوز هیچ استانی در «{modeTitles[mode]}» داده‌ای ندارد.
        </Typography>
      </Stack>
    );
  }
  const [t1, t2, t3, t4] = scale.thresholds;
  const ranges: { lo: number; hi: number | null }[] = [
    { lo: scale.minNonZero, hi: t1 },
    { lo: t1 + 1, hi: t2 },
    { lo: t2 + 1, hi: t3 },
    { lo: t3 + 1, hi: t4 },
    { lo: t4 + 1, hi: null },
  ];
  return (
    <Stack direction="row" alignItems="center" gap={1.25} flexWrap="wrap" sx={{ px: 1.5, py: 0.75 }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ ml: 0.5 }}>
        راهنمای رنگ ({modeTitles[mode]}):
      </Typography>
      <Stack direction="row" alignItems="center" gap={0.5}>
        <Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: heatBucketColor(theme, 0), border: '1px solid', borderColor: 'divider' }} />
        <Typography variant="caption" color="text.secondary" sx={{ fontFeatureSettings: '"tnum"' }}>
          بدون درخواست
        </Typography>
      </Stack>
      {ranges.map((r, i) => {
        const bucket = (i + 1) as HeatBucket;
        if (r.hi != null && r.lo > r.hi) return null;
        const swatch = heatBucketColor(theme, bucket);
        const lo = formatHeatValue(r.lo);
        const hi = r.hi == null ? null : formatHeatValue(r.hi);
        const labelText =
          r.hi == null
            ? `بیش از ${formatHeatValue(scale.thresholds[3])}`
            : lo === hi
              ? lo
              : `${lo} – ${hi}`;
        return (
          <Stack key={bucket} direction="row" alignItems="center" gap={0.5}>
            <Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: swatch, border: '1px solid', borderColor: 'divider' }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontFeatureSettings: '"tnum"' }}>
              {labelText}
            </Typography>
          </Stack>
        );
      })}
      <Typography variant="caption" color="text.disabled" sx={{ ml: 'auto', fontFeatureSettings: '"tnum"' }}>
        بیشینه: {formatHeatValue(scale.max)}
      </Typography>
    </Stack>
  );
}

const LAND_STROKE = '#101010';
const LAND_STROKE_WIDTH = 1.15;

function StatBlock({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Box sx={{ py: 0.65 }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block' }}>
        {label}
      </Typography>
      <Typography variant="body1" fontWeight={800} sx={{ fontFeatureSettings: '"tnum"', lineHeight: 1.35 }}>
        {value}
      </Typography>
      {hint ? (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.45 }}>
          {hint}
        </Typography>
      ) : null}
    </Box>
  );
}

function pct(part: number, total: number): string {
  if (total <= 0) return '۰';
  return ((100 * part) / total).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

export function HqInternshipIranProvinceMapPanel({
  metrics,
  reportKind = 'permit',
}: {
  metrics: HqInternshipProvinceMapMetricRow[];
  reportKind?: HqIranMapReportKind;
}) {
  const theme = useTheme();
  const modeTitles = heatModeTitles(reportKind);
  const isLocationReport = reportKind === 'location';
  const isProcessReport = reportKind === 'classification' || reportKind === 'staff_assignment' || reportKind === 'grade_certificate';
  const hideRejected = hideRejectedHeatMode(reportKind);
  const detailLabels = processDetailLabels(reportKind);
  const [heatMode, setHeatMode] = useState<HeatMode>('submitted');
  const [hovered, setHovered] = useState<CompoundMetricEntry | null>(null);
  const [geoName, setGeoName] = useState<string | null>(null);
  const [pinnedGeoName, setPinnedGeoName] = useState<string | null>(null);
  const [pinnedRow, setPinnedRow] = useState<CompoundMetricEntry | null>(null);

  useEffect(() => {
    if (hideRejected && heatMode === 'rejected') {
      setHeatMode('submitted');
    }
  }, [hideRejected, heatMode]);

  const lookupByGeo = useMemo(() => {
    const lookups = buildProvinceMetricLookups(metrics);
    return (g: string): CompoundMetricEntry | undefined => lookupMetricEntry(g, lookups, metrics);
  }, [metrics]);

  const heatScale = useMemo(() => {
    const values: number[] = [];
    const consumedCompoundGeos = new Set<string>();
    const isInAnyCompound = (row: HqInternshipProvinceMapMetricRow) =>
      COMPOUND_PROVINCES.some((cfg) => cfg.subAdmins.some((sub) => sub.match(row)));

    for (const cfg of COMPOUND_PROVINCES) {
      if (consumedCompoundGeos.has(cfg.geoFa)) continue;
      consumedCompoundGeos.add(cfg.geoFa);
      const merged = lookupCompoundEntry(cfg.geoFa, metrics);
      if (merged) values.push(heatValue(merged, heatMode));
    }
    for (const row of metrics) {
      if (isInAnyCompound(row)) continue;
      values.push(heatValue(row, heatMode));
    }
    return buildHeatScale(values);
  }, [metrics, heatMode]);

  const onEnterGeo = useCallback(
    (name: string) => {
      setGeoName(name);
      setHovered(lookupByGeo(name) ?? null);
    },
    [lookupByGeo],
  );

  const onLeaveGeo = useCallback(() => {
    setGeoName(null);
    setHovered(null);
  }, []);

  const onClickGeo = useCallback(
    (name: string) => {
      const same = pinnedGeoName && canonicalGeoName(pinnedGeoName) === canonicalGeoName(name);
      if (same) {
        setPinnedGeoName(null);
        setPinnedRow(null);
        return;
      }
      setPinnedGeoName(name);
      setPinnedRow(lookupByGeo(name) ?? null);
    },
    [lookupByGeo, pinnedGeoName],
  );

  const clearPin = useCallback(() => {
    setPinnedGeoName(null);
    setPinnedRow(null);
  }, []);

  useEffect(() => {
    if (!pinnedGeoName) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearPin();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinnedGeoName, clearPin]);

  useEffect(() => {
    if (!pinnedGeoName) return;
    setPinnedRow(lookupByGeo(pinnedGeoName) ?? null);
  }, [lookupByGeo, pinnedGeoName]);

  const isPinned = !!pinnedGeoName;
  const baseDetail = pinnedRow ?? hovered;
  const detailGeoName = pinnedGeoName ?? geoName;

  const [subAdmin, setSubAdmin] = useState<string>('ALL');
  const activeCompoundGeo = baseDetail?.compound?.geoFa ?? null;
  useEffect(() => {
    setSubAdmin('ALL');
  }, [activeCompoundGeo]);

  const detail = useMemo<CompoundMetricEntry | null>(() => {
    if (!baseDetail) return null;
    if (!baseDetail.compound || subAdmin === 'ALL') return baseDetail;
    const sa = baseDetail.compound.subAdmins.find((s) => s.id === subAdmin);
    return sa ? sa.row : baseDetail;
  }, [baseDetail, subAdmin]);

  return (
    <Stack gap={2}>
      <Stack direction={{ xs: 'column', lg: 'row' }} gap={2.25} alignItems="stretch">
        <Paper
          elevation={0}
          sx={{
            flex: 1,
            minWidth: 0,
            borderRadius: 2,
            border: '1px solid',
            borderColor: alpha(theme.palette.primary.main, 0.22),
            background: `radial-gradient(120% 90% at 10% 0%, ${alpha(theme.palette.primary.main, 0.14)} 0%, transparent 55%), ${alpha(
              theme.palette.background.paper,
              0.96,
            )}`,
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ ...hqWorkflowSectionHeaderRowSx(theme, { roundTop: true }), position: 'relative' }}
          >
            <Stack direction="row" gap={1} alignItems="center">
              <MapOutlinedIcon sx={{ fontSize: 22, color: 'inherit', opacity: 0.92 }} />
              <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'inherit' }}>
                نقشهٔ تجمیع استانی
              </Typography>
            </Stack>
            <FormControl size="small" sx={{ minWidth: 220, ...hqWorkflowHeaderOutlinedFieldSx(theme) }} variant="outlined">
              <InputLabel id="internship-iran-map-heat-label">شدت رنگ</InputLabel>
              <Select
                labelId="internship-iran-map-heat-label"
                label="شدت رنگ"
                value={heatMode}
                onChange={(e) => setHeatMode(e.target.value as HeatMode)}
              >
                <MenuItem value="submitted">
                  {isLocationReport
                    ? 'درخواست‌های ثبت محل'
                    : isProcessReport
                      ? modeTitles.submitted
                      : 'درخواست‌های ارسال‌شده'}
                </MenuItem>
                <MenuItem value="issued">
                  {isLocationReport ? 'تأیید شده' : isProcessReport ? modeTitles.issued : 'مجوزهای صادرشده'}
                </MenuItem>
                {!hideRejected ? <MenuItem value="rejected">رد شده</MenuItem> : null}
                <MenuItem value="grade11">پایه یازدهم</MenuItem>
                <MenuItem value="grade12">پایه دوازدهم</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <HeatLegend scale={heatScale} mode={heatMode} reportKind={reportKind} />
          <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, display: 'block', pb: 1, lineHeight: 1.55 }}>
            رنگ هر استان بر اساس {modeTitles[heatMode]} و کوانتایل‌بندی روی استان‌های دارای داده محاسبه می‌شود؛ حرکت ماوس روی هر استان جزئیات همان حوزه را نشان می‌دهد و زوم با چرخ ماوس داخل کادر نقشه فعال است.
          </Typography>
          <Box
            dir="ltr"
            sx={{
              position: 'relative',
              width: '100%',
              height: { xs: 380, sm: 440, md: 500 },
              mx: 'auto',
              maxWidth: '100%',
              borderRadius: 1,
              overflow: 'hidden',
              bgcolor: theme.palette.mode === 'dark' ? '#1e2630' : '#d8e8f8',
              border: '1px solid',
              borderColor: alpha(theme.palette.divider, theme.palette.mode === 'dark' ? 0.9 : 1),
              '& svg': { display: 'block', mx: 'auto', maxWidth: '100%', height: '100%' },
            }}
          >
            <ComposableMap
              projection="geoMercator"
              projectionConfig={{ center: [53.5, 32.6], scale: 1650 }}
              width={960}
              height={520}
              style={{ background: 'transparent' }}
            >
              <ZoomableGroup zoom={1} minZoom={0.65} maxZoom={6}>
                <Geographies geography={IRAN_PROVINCES_GEOGRAPHY}>
                  {({ geographies, projection }) => (
                    <>
                      {geographies.map((geo) => {
                        const gadm = String((geo.properties as { NAME_1?: string }).NAME_1 ?? '');
                        const nameFa = provinceFaFromGadmName(gadm);
                        const row = lookupByGeo(nameFa);
                        const hv = heatValue(row, heatMode);
                        const bucket = heatScale.bucketFor(hv);
                        const macro = iranMacroBaseFillForGadm(gadm);
                        const fill = fillForHeatBucket(theme, macro, bucket);
                        const isHover = !!detailGeoName && canonicalGeoName(detailGeoName) === canonicalGeoName(nameFa);
                        const isPinnedHere =
                          !!pinnedGeoName && canonicalGeoName(pinnedGeoName) === canonicalGeoName(nameFa);
                        const activeStroke = isPinnedHere ? theme.palette.secondary.dark : theme.palette.primary.dark;
                        const activeWidth = isPinnedHere ? 2.6 : isHover ? 2 : LAND_STROKE_WIDTH;
                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            onMouseEnter={() => onEnterGeo(nameFa)}
                            onMouseLeave={onLeaveGeo}
                            onFocus={() => onEnterGeo(nameFa)}
                            onBlur={onLeaveGeo}
                            onClick={() => onClickGeo(nameFa)}
                            style={{
                              default: {
                                fill,
                                stroke: isPinnedHere ? activeStroke : LAND_STROKE,
                                strokeWidth: activeWidth,
                                outline: 'none',
                                cursor: 'pointer',
                                transition: 'fill 0.16s ease, stroke-width 0.16s ease, filter 0.16s ease',
                                filter: isPinnedHere
                                  ? `brightness(${theme.palette.mode === 'dark' ? 1.16 : 1.08})`
                                  : 'none',
                              },
                              hover: {
                                fill,
                                stroke: activeStroke,
                                strokeWidth: isPinnedHere ? 2.6 : 2,
                                outline: 'none',
                                cursor: 'pointer',
                                filter: `brightness(${theme.palette.mode === 'dark' ? 1.14 : 1.07})`,
                              },
                              pressed: {
                                fill,
                                stroke: activeStroke,
                                strokeWidth: 2.6,
                                outline: 'none',
                                cursor: 'pointer',
                              },
                            }}
                            tabIndex={0}
                            aria-label={nameFa}
                            aria-pressed={isPinnedHere || undefined}
                          />
                        );
                      })}
                      <g className="internship-iran-province-labels" style={{ pointerEvents: 'none' }}>
                        {geographies.map((geo) => {
                          const gadm = String((geo.properties as { NAME_1?: string }).NAME_1 ?? '');
                          const nameFa = provinceFaFromGadmName(gadm);
                          let pt: [number, number];
                          try {
                            pt = projection(geoCentroid(geo as never)) as [number, number];
                          } catch {
                            return null;
                          }
                          if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
                          const fs = nameFa.length > 14 ? 8 : nameFa.length > 8 ? 9.2 : 10.4;
                          return (
                            <text
                              key={`lbl-${geo.rsmKey}`}
                              x={pt[0]}
                              y={pt[1]}
                              textAnchor="middle"
                              dominantBaseline="central"
                              style={{
                                fontFamily: '"Vazirmatn", "IRANSans", Tahoma, sans-serif',
                                fontSize: fs,
                                fontWeight: 800,
                                fill: '#1a1a1a',
                                stroke: '#ffffff',
                                strokeWidth: 2.4,
                                paintOrder: 'stroke fill',
                              }}
                            >
                              {nameFa}
                            </text>
                          );
                        })}
                      </g>
                    </>
                  )}
                </Geographies>
              </ZoomableGroup>
            </ComposableMap>
          </Box>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            width: { xs: '100%', lg: 320 },
            flexShrink: 0,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            overflow: 'hidden',
            bgcolor: 'background.paper',
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={hqWorkflowSectionHeaderRowSx(theme, { roundTop: true })}
          >
            <Typography variant="overline" fontWeight={800} sx={{ color: 'inherit', letterSpacing: 0.6 }}>
              جزئیات استان
            </Typography>
            <Stack direction="row" gap={0.5} alignItems="center">
              {isPinned ? (
                <Tooltip title="برداشتن قفل استان — جزئیات دوباره با حرکت ماوس عوض می‌شود (Esc)">
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    startIcon={<CloseIcon sx={{ fontSize: 16 }} />}
                    onClick={clearPin}
                    sx={{ minHeight: 26, py: 0.25, px: 1, fontWeight: 800, fontSize: 11, lineHeight: 1.4 }}
                  >
                    برداشتن قفل
                  </Button>
                </Tooltip>
              ) : (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<PushPinOutlinedIcon sx={{ fontSize: 14 }} />}
                  label="کلیک: قفل کردن استان"
                  sx={{ color: 'inherit', borderColor: alpha(theme.palette.common.white, 0.5), fontWeight: 700, height: 24 }}
                />
              )}
            </Stack>
          </Stack>
          <Box sx={{ p: 2 }}>
            {!detail ? (
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.85 }}>
                نشانگر را روی هر استان ببرید تا شاخص‌های آن همین‌جا نمایش داده شود.
                <br />
                برای قفل کردن جزئیات یک استان (تا با حرکت ماوس عوض نشود) <b>روی همان استان کلیک</b> کنید.
              </Typography>
            ) : (
              <Stack gap={1.1}>
                <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                  <Typography variant="h6" fontWeight={900} sx={{ lineHeight: 1.25 }}>
                    {organTerritoryTitle(detail.provinceName, detailGeoName ?? '—')}
                  </Typography>
                  {isPinned ? (
                    <Chip
                      size="small"
                      color="secondary"
                      icon={<PushPinIcon sx={{ fontSize: 14 }} />}
                      label="استان قفل‌شده"
                      sx={{ fontWeight: 800, height: 22 }}
                    />
                  ) : null}
                </Stack>
                <OrganUnitCodeCaption localId={detail.provinceLocalId} />

                {baseDetail?.compound ? (
                  <Stack gap={0.5}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary">
                      حوزهٔ اداری در این استان
                    </Typography>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={subAdmin}
                      onChange={(_, v) => {
                        if (v == null) return;
                        setSubAdmin(String(v));
                      }}
                      sx={{
                        flexWrap: 'wrap',
                        gap: 0.5,
                        '& .MuiToggleButton-root': {
                          border: '1px solid',
                          borderColor: 'divider',
                          fontWeight: 700,
                          fontSize: '0.72rem',
                          py: 0.35,
                          px: 1,
                        },
                      }}
                    >
                      <ToggleButton value="ALL">هر دو</ToggleButton>
                      {baseDetail.compound.subAdmins.map((sa) => (
                        <ToggleButton key={sa.id} value={sa.id}>
                          {sa.label}
                        </ToggleButton>
                      ))}
                    </ToggleButtonGroup>
                  </Stack>
                ) : null}

                <Divider sx={{ my: 0.5 }} />

                <StatBlock
                  label={
                    detailLabels?.total ??
                    (isLocationReport ? 'درخواست ثبت محل' : 'درخواست مجوز (ارسال مدرسه)')
                  }
                  value={detail.permitRequests.toLocaleString('fa-IR')}
                />
                <StatBlock
                  label={detailLabels?.primary ?? (isLocationReport ? 'تأیید شده' : 'مجوز صادرشده')}
                  value={detail.issued.toLocaleString('fa-IR')}
                  hint={`${pct(detail.issued, detail.permitRequests)}٪ ${detailLabels?.primaryHint ?? 'از درخواست‌ها'}`}
                />
                {!hideRejected ? (
                  <StatBlock
                    label="رد شده"
                    value={detail.rejected.toLocaleString('fa-IR')}
                    hint={`${pct(detail.rejected, detail.permitRequests)}٪ از درخواست‌ها`}
                  />
                ) : null}
                <StatBlock
                  label={detailLabels?.secondary ?? (isLocationReport ? 'در جریان بررسی' : 'در گردش کار')}
                  value={detail.inWorkflow.toLocaleString('fa-IR')}
                  hint={`${pct(detail.inWorkflow, detail.permitRequests)}٪ ${detailLabels?.secondaryHint ?? 'از درخواست‌ها'}`}
                />
                <StatBlock
                  label={detailLabels?.quaternary ?? (isLocationReport ? 'در انتظار بررسی' : 'اصلاح مدیر')}
                  value={detail.managerPending.toLocaleString('fa-IR')}
                  hint={`${pct(detail.managerPending, detail.permitRequests)}٪ ${detailLabels?.quaternaryHint ?? 'از درخواست‌ها'}`}
                />

                <Divider sx={{ my: 0.5 }} />

                <Typography variant="caption" fontWeight={800} color="text.secondary">
                  تفکیک پایه
                </Typography>
                <StatBlock
                  label="پایه یازدهم"
                  value={detail.grade11.toLocaleString('fa-IR')}
                  hint={
                    detailLabels
                      ? detailLabels.gradePrimaryHint(detail.grade11Issued, detail.grade11Rejected)
                      : isLocationReport
                        ? `تأیید: ${detail.grade11Issued.toLocaleString('fa-IR')}`
                        : `صادر: ${detail.grade11Issued.toLocaleString('fa-IR')} — رد: ${detail.grade11Rejected.toLocaleString('fa-IR')}`
                  }
                />
                <StatBlock
                  label="پایه دوازدهم"
                  value={detail.grade12.toLocaleString('fa-IR')}
                  hint={
                    detailLabels
                      ? detailLabels.gradePrimaryHint(detail.grade12Issued, detail.grade12Rejected)
                      : isLocationReport
                        ? `تأیید: ${detail.grade12Issued.toLocaleString('fa-IR')}`
                        : `صادر: ${detail.grade12Issued.toLocaleString('fa-IR')} — رد: ${detail.grade12Rejected.toLocaleString('fa-IR')}`
                  }
                />
              </Stack>
            )}
          </Box>
        </Paper>
      </Stack>
    </Stack>
  );
}
