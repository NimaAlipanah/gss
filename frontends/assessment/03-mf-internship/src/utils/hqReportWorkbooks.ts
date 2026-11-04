import type {
  HqInternshipAnalyticsBucket,
  HqInternshipAnalyticsByProvinceRow,
  HqInternshipAnalyticsByRegionRow,
  HqInternshipAnalyticsBySchoolRow,
  HqInternshipAnalyticsReportData,
  HqLocationAnalyticsByProvinceRow,
  HqLocationAnalyticsByRegionRow,
  HqLocationAnalyticsBySchoolRow,
  HqLocationAnalyticsReportData,
} from '../api/hqAnalytics';
import type { HqProcessRichAnalyticsBase, HqProcessTerritoryRow } from '../api/hqProcessAnalytics';
import {
  ACADEMIC_YEAR_OPTIONS,
  LOCATION_LABELS,
  PERIOD_LABELS,
  STUDENT_GENDER_LABELS,
} from '../constants';
import type { HqProcessTerritoryMetricLabels } from '../pages/hq/hqProcessAnalyticsReportConfig';
import { academicYearDistributionLabel, locationScopeDistributionLabel } from '../pages/hq/hqProcessAnalyticsLabels';
import type {
  OverviewDashboardData,
  OverviewFilters,
  OverviewTerritoryRow,
  SchoolMajorProgressRow,
} from '../pages/hq/hqInternshipOverviewAdapter';
import { formatOrganUnitCode, organTerritoryTitle } from './hqOrganUnitDisplay';
import { formatInternshipAnalyticsTimeBucketLabel } from './hqInternshipAnalyticsTimeLabels';
import { buildLiveFilterControl, columnNumber, type LiveFieldInput } from './excelLiveFilter';
import { isOrgDescendant, isOrgPathEqual, longestOrgAncestor, looksLikeOrgPath, orgPathKey } from './hqOrgPath';
import { IRAN_PROVINCE_ORG_UNITS } from '../config/iranProvinceOrgUnits';
import { getOrganNamesByPaths } from '../api/baseEntity';
import {
  excelColLetter,
  placeDashboardCharts,
  downloadProfessionalWorkbook,
  type CellValue,
  type ColumnKind,
  type ProChart,
  type ProColumn,
  type ProSheet,
  type ProWorkbook,
} from './professionalExcel';

type Metric = { label: string; value: number | string; kind: ColumnKind };

const NOTE =
  'برگهٔ فیلتر فهرست آبشاری دارد: اول استان، بعد فقط مناطق همان استان، بعد فقط مدارس همان منطقه. «همه» یا خانهٔ خالی یعنی بدون محدودیت. فیلتر سرستون هر جدول همان لحظه ردیف‌ها را کم می‌کند.';
const ATTENTION_SHEET = 'نیازمند توجه';

function ymd(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function labelOf(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return 'همه';
  return map[value] ?? value;
}

function yearLabel(value: string | null | undefined): string {
  if (!value) return 'همه';
  return ACADEMIC_YEAR_OPTIONS.find((o) => o.value === value)?.label ?? academicYearDistributionLabel(value, value);
}

function bucketFa(bucket: string | null | undefined): string {
  if (bucket === 'day') return 'روز';
  if (bucket === 'week') return 'هفته';
  if (bucket === 'month') return 'ماه';
  return bucket || 'هفته';
}

function percentFormula(totalCol: number, partCol: number) {
  const total = excelColLetter(totalCol);
  const part = excelColLetter(partCol);
  return (excelRow: number) => `IF(${total}${excelRow}=0,0,${part}${excelRow}/${total}${excelRow})`;
}

function metricsSheet(name: string, title: string, items: Metric[]): ProSheet {
  return {
    name,
    title,
    columns: [
      { header: 'شاخص', key: 'label', kind: 'text', width: 38 },
      { header: 'مقدار', key: 'value', width: 22 },
    ],
    rows: items.map((item) => ({
      label: item.label,
      value: item.kind === 'text' || item.kind === 'datetime' || item.kind === 'date' ? item.value : Number(item.value),
    })),
    rowKinds: items.map((item) => ({ value: item.kind })),
  };
}

type Analysis =
  | { kind: 'rate'; header: string; part: string; total: string }
  | { kind: 'ratio'; header: string; part: string; total: string }
  | { kind: 'share'; header: string; part: string }
  | { kind: 'rank'; header: string; part: string };

/** ستون‌های تحلیلی فرمولی: نرخ، نسبت، سهم از کل و رتبه. با تغییر عدد یا فیلتر سرستون دوباره حساب می‌شوند. */
function addAnalysis(sheet: ProSheet, specs: Analysis[]): ProSheet {
  const last = 2 + sheet.rows.length;
  const has = (key: string) => sheet.columns.some((column) => column.key === key);
  const letter = (key: string) => excelColLetter(columnNumber(sheet.columns, key));
  const num = (row: Record<string, CellValue>, key: string) => {
    const value = Number(row[key]);
    return Number.isFinite(value) ? value : 0;
  };
  const extra: ProColumn[] = [];
  specs.forEach((spec, index) => {
    if (!has(spec.part) || (('total' in spec) && !has(spec.total))) return;
    const key = `an${index}_${spec.part}`;
    const p = letter(spec.part);
    const range = `$${p}$3:$${p}$${last}`;
    if (spec.kind === 'rate' || spec.kind === 'ratio') {
      const t = letter(spec.total);
      extra.push({
        header: spec.header,
        key,
        kind: 'formula',
        numFmt: spec.kind === 'rate' ? '0.0%' : '#,##0.00',
        formula: (r) => `IF(N(${t}${r})=0,0,${p}${r}/${t}${r})`,
      });
      for (const row of sheet.rows) {
        const total = num(row, spec.total);
        row[key] = total ? num(row, spec.part) / total : 0;
      }
    } else if (spec.kind === 'share') {
      const sum = sheet.rows.reduce((acc, row) => acc + num(row, spec.part), 0);
      extra.push({
        header: spec.header,
        key,
        kind: 'formula',
        numFmt: '0.0%',
        formula: (r) => `IF(SUM(${range})=0,0,${p}${r}/SUM(${range}))`,
      });
      for (const row of sheet.rows) row[key] = sum ? num(row, spec.part) / sum : 0;
    } else {
      extra.push({
        header: spec.header,
        key,
        kind: 'formula',
        numFmt: '0',
        formula: (r) => `RANK(${p}${r},${range},0)`,
      });
      const sorted = sheet.rows.map((row) => num(row, spec.part)).sort((a, b) => b - a);
      for (const row of sheet.rows) row[key] = sorted.indexOf(num(row, spec.part)) + 1;
    }
  });
  sheet.columns = [...sheet.columns, ...extra];
  return sheet;
}

function countSheet(name: string, title: string, rows: Array<{ title: string; count: number }>, valueHeader = 'تعداد'): ProSheet {
  return addAnalysis(
    {
      name,
      title,
      columns: [
        { header: 'عنوان', key: 'title', kind: 'text', width: 36 },
        { header: valueHeader, key: 'count', kind: 'int', width: 16 },
      ],
      rows: rows.filter((row) => row.title),
    },
    [
      { kind: 'share', header: 'سهم از کل', part: 'count' },
      { kind: 'rank', header: 'رتبه', part: 'count' },
    ],
  );
}

type FlowRow = { title: string; requests: number; done: number; rejected?: number; pending?: number; other?: number };

/** جدول تفصیلی یک بُعد (رشته، سال، شاخه، …) با همهٔ وضعیت‌ها و نرخ‌ها. */
function flowDetailSheet(
  name: string,
  title: string,
  dimHeader: string,
  labels: { requests: string; done: string; rejected?: string; pending?: string; other?: string },
  rows: FlowRow[],
): ProSheet {
  const columns: ProColumn[] = [
    { header: dimHeader, key: 'title', kind: 'text', width: 32 },
    { header: labels.requests, key: 'requests', kind: 'int' },
    { header: labels.done, key: 'done', kind: 'int' },
  ];
  if (labels.rejected) columns.push({ header: labels.rejected, key: 'rejected', kind: 'int' });
  if (labels.pending) columns.push({ header: labels.pending, key: 'pending', kind: 'int' });
  if (labels.other) columns.push({ header: labels.other, key: 'other', kind: 'int' });
  const specs: Analysis[] = [{ kind: 'rate', header: `درصد ${labels.done}`, part: 'done', total: 'requests' }];
  if (labels.rejected) specs.push({ kind: 'rate', header: `درصد ${labels.rejected}`, part: 'rejected', total: 'requests' });
  if (labels.pending) specs.push({ kind: 'rate', header: `درصد ${labels.pending}`, part: 'pending', total: 'requests' });
  if (labels.other) specs.push({ kind: 'rate', header: `درصد ${labels.other}`, part: 'other', total: 'requests' });
  specs.push(
    { kind: 'share', header: `سهم از کل ${labels.requests}`, part: 'requests' },
    { kind: 'share', header: `سهم از کل ${labels.done}`, part: 'done' },
    { kind: 'rank', header: `رتبهٔ ${labels.requests}`, part: 'requests' },
    { kind: 'rank', header: `رتبهٔ ${labels.done}`, part: 'done' },
  );
  return addAnalysis(
    {
      name,
      title,
      columns,
      rows: rows
        .filter((row) => row.title)
        .sort((a, b) => b.requests - a.requests)
        .map((row) => ({ ...row })),
    },
    specs,
  );
}

/** پایه به تفکیک استان، از byGrade هر ردیف استان. */
function provinceGradeSheet(
  rows: Array<{ province: string; byGrade?: Record<string, { total: number; done: number; rejected: number }> }>,
  labels: { total: string; done: string },
): ProSheet {
  const gradeFa = (key: string) =>
    key === '10' ? 'دهم' : key === '11' ? 'یازدهم' : key === '12' ? 'دوازدهم' : key ? `پایه ${key}` : 'نامشخص';
  const out: Array<Record<string, CellValue>> = [];
  for (const row of rows) {
    for (const [grade, v] of Object.entries(row.byGrade ?? {})) {
      out.push({ province: row.province, grade: gradeFa(grade), total: v.total, done: v.done, rejected: v.rejected });
    }
  }
  return addAnalysis(
    {
      name: 'استان × پایه',
      title: 'هر استان به تفکیک پایه تحصیلی',
      columns: [
        { header: 'استان', key: 'province', kind: 'text', width: 24 },
        { header: 'پایه', key: 'grade', kind: 'text', width: 14 },
        { header: labels.total, key: 'total', kind: 'int' },
        { header: labels.done, key: 'done', kind: 'int' },
        { header: 'رد شده', key: 'rejected', kind: 'int' },
      ],
      rows: out,
    },
    [
      { kind: 'rate', header: `درصد ${labels.done}`, part: 'done', total: 'total' },
      { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'total' },
      { kind: 'share', header: 'سهم از کل کشور', part: 'total' },
    ],
  );
}

function notesSheet(notes: string[]): ProSheet | null {
  const rows = notes.map((note) => note.trim()).filter(Boolean);
  if (!rows.length) return null;
  return {
    name: 'یادداشت',
    title: 'توضیح گزارش',
    columns: [{ header: 'یادداشت', key: 'note', kind: 'text', width: 90 }],
    rows: rows.map((note) => ({ note })),
  };
}

type DashRow = {
  label: string;
  value: number | string;
  kind: ColumnKind | 'text';
  formula?: string;
};

function mixedMetricsSheet(name: string, title: string, rows: DashRow[]): ProSheet {
  return {
    name,
    title,
    autoFilter: false,
    columns: [
      { header: 'شاخص', key: 'label', kind: 'text', width: 42 },
      {
        header: 'مقدار',
        key: 'value',
        formula: (excelRow) => rows[excelRow - 3]?.formula ?? '0',
      },
    ],
    rows: rows.map((row) => ({
      label: row.label,
      value: row.formula && row.kind === 'percent' && typeof row.value === 'number' ? row.value / 100 : row.value,
    })),
    rowKinds: rows.map((row) => ({
      value: row.formula ? ('formula' as const) : row.kind === 'text' ? ('text' as const) : row.kind,
    })),
    rowNumFmts: rows.map((row) => ({
      value: row.kind === 'percent' ? '0.0%' : row.kind === 'decimal' ? '#,##0.00' : '#,##0',
    })),
  };
}

function territoryFields(
  fact: ProSheet,
  initial?: { province?: string; region?: string; school?: string },
): LiveFieldInput[] {
  const has = (key: string) => fact.columns.some((column) => column.key === key);
  const fields: LiveFieldInput[] = [];
  if (has('province')) fields.push({ label: 'استان', factCol: columnNumber(fact.columns, 'province'), initial: initial?.province });
  else if (fact.name === 'استان' && has('name')) {
    fields.push({ label: 'استان', factCol: columnNumber(fact.columns, 'name'), initial: initial?.province });
  }
  if (has('region')) {
    fields.push({
      label: 'منطقه',
      factCol: columnNumber(fact.columns, 'region'),
      initial: initial?.region,
      cascadeParents: has('province') || fact.name === 'استان' ? ['استان'] : [],
    });
  } else if (fact.name === 'منطقه' && has('name')) {
    fields.push({
      label: 'منطقه',
      factCol: columnNumber(fact.columns, 'name'),
      initial: initial?.region,
      cascadeParents: has('province') ? ['استان'] : [],
    });
  }
  if (fact.name === 'مدرسه' && has('name')) {
    const parents = [...(has('province') ? ['استان'] : []), ...(has('region') ? ['منطقه'] : [])];
    fields.push({
      label: 'مدرسه',
      factCol: columnNumber(fact.columns, 'name'),
      initial: initial?.school,
      cascadeParents: parents,
    });
    fields.push({
      label: 'جستجوی نام مدرسه',
      factCol: columnNumber(fact.columns, 'name'),
      mode: 'contains',
    });
  }
  return fields;
}

function installTerritoryFilters(input: {
  fact: ProSheet;
  fields: LiveFieldInput[];
  scopeNotes: Array<{ label: string; value: string }>;
}): {
  sheets: ProSheet[];
  sumFormula: (key: string) => string;
  countFormula: (key: string, criteriaExpr: string) => string;
  cached: (key: string) => number;
} {
  input.fact.title = `${input.fact.title} — فیلتر سرستون فقط همین جدول را پنهان می‌کند.`;
  const control = buildLiveFilterControl({ fact: input.fact, fields: input.fields, scopeNotes: input.scopeNotes });
  const first = 3;
  const last = 2 + input.fact.rows.length;
  const measureCol = (key: string) => (input.fact.columns.some((column) => column.key === key) ? columnNumber(input.fact.columns, key) : 0);
  const sumFormula = (key: string) => {
    const col = measureCol(key);
    return col ? control.sumIfs(input.fact.name, col, first, last) : '0';
  };
  const cached = (key: string) =>
    input.fact.rows.reduce((sum, row) => {
      if (!control.matches(row, input.fact.columns)) return sum;
      const value = Number(row[key]);
      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);
  return {
    sheets: [control.filterSheet, ...(control.listSheet ? [control.listSheet] : [])],
    sumFormula,
    countFormula: (key, criteriaExpr) => {
      const col = measureCol(key);
      return col ? control.countIfs(input.fact.name, first, last, [{ factCol: col, criteriaExpr }]) : '0';
    },
    cached,
  };
}

function liveCountSheet(
  name: string,
  title: string,
  items: Array<{ title: string; key: string }>,
  sumFormula: (key: string) => string,
  cached: (key: string) => number,
): ProSheet {
  return {
    name,
    title,
    autoFilter: false,
    columns: [
      { header: 'عنوان', key: 'title', kind: 'text', width: 36 },
      {
        header: 'تعداد',
        key: 'count',
        kind: 'formula',
        numFmt: '#,##0',
        formula: (excelRow) => sumFormula(items[excelRow - 3]?.key ?? ''),
      },
      {
        header: 'سهم از کل',
        key: 'share',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (r) => `IF(SUM($B$3:$B$${items.length + 2})=0,0,B${r}/SUM($B$3:$B$${items.length + 2}))`,
      },
    ],
    rows: (() => {
      const total = items.reduce((sum, item) => sum + cached(item.key), 0);
      return items.map((item) => ({ title: item.title, count: cached(item.key), share: total ? cached(item.key) / total : 0 }));
    })(),
  };
}

function keepSheet(sheet: ProSheet | null | undefined): sheet is ProSheet {
  return Boolean(
    sheet &&
      (sheet.hidden ||
        sheet.name === 'داشبورد' ||
        sheet.name === 'فیلتر' ||
        sheet.name === ATTENTION_SHEET ||
        sheet.rows.length > 0),
  );
}

function catalogProvinceName(path: string | null | undefined): string {
  const key = orgPathKey(path);
  if (!key) return '';
  const hit = IRAN_PROVINCE_ORG_UNITS.find((unit) => orgPathKey(unit.path) === key);
  return hit ? organTerritoryTitle(hit.name, '') : '';
}

function displayTerritory(name?: string | null, path?: string | null): string {
  const fromName = organTerritoryTitle(name, '');
  if (fromName && !looksLikeOrgPath(fromName)) return fromName;
  const fromCatalog = catalogProvinceName(path);
  if (fromCatalog) return fromCatalog;
  if (fromName) return fromName;
  if (path && !looksLikeOrgPath(path)) return organTerritoryTitle(path, '—');
  return path ? organTerritoryTitle(path, '—') : '—';
}

function addRemain(sheet: ProSheet, specs: Array<{ header: string; total: string; part: string }>): ProSheet {
  const has = (key: string) => sheet.columns.some((column) => column.key === key);
  const letter = (key: string) => excelColLetter(columnNumber(sheet.columns, key));
  const extra: ProColumn[] = [];
  specs.forEach((spec, index) => {
    if (!has(spec.part) || !has(spec.total)) return;
    const key = `rm${index}_${spec.part}`;
    const total = letter(spec.total);
    const part = letter(spec.part);
    extra.push({
      header: spec.header,
      key,
      kind: 'formula',
      numFmt: '#,##0',
      formula: (row) => `MAX(0,N(${total}${row})-N(${part}${row}))`,
    });
    for (const row of sheet.rows) {
      const t = Number(row[spec.total]);
      const p = Number(row[spec.part]);
      row[key] = Math.max(0, (Number.isFinite(t) ? t : 0) - (Number.isFinite(p) ? p : 0));
    }
  });
  sheet.columns = [...sheet.columns, ...extra];
  return sheet;
}

function metricNumber(row: Record<string, CellValue>, key: string): number {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : 0;
}

function attentionSheet(
  rows: Array<Record<string, CellValue>>,
  identity: Array<{ header: string; key: string }>,
  metrics: Array<{ header: string; key: string }>,
  checks: Array<{ reason: string; test: (row: Record<string, CellValue>) => boolean }>,
): ProSheet | null {
  const out: Array<Record<string, CellValue>> = [];
  for (const row of rows) {
    const reasons = checks.filter((check) => check.test(row)).map((check) => check.reason);
    if (!reasons.length) continue;
    out.push({ ...row, reason: reasons.join('؛ ') });
  }
  if (!out.length) return null;
  return {
    name: ATTENTION_SHEET,
    title: 'واحدهایی که در این خروجی نیاز به پیگیری دارند — فیلتر سرستون همان لحظه کار می‌کند',
    columns: [
      { header: 'علت', key: 'reason', kind: 'text', width: 42 },
      ...identity.map((col) => ({ header: col.header, key: col.key, kind: 'text' as const, width: 22 })),
      ...metrics.map((col) => ({ header: col.header, key: col.key, kind: 'int' as const })),
    ],
    rows: out,
  };
}

function territoryBaseColumns(nameHeader: string, codeHeader: string): ProColumn[] {
  return [
    { header: nameHeader, key: 'name', kind: 'text', width: 28 },
    { header: codeHeader, key: 'code', kind: 'text', width: 14 },
  ];
}

const METRIC_FA: Record<string, string> = {
  total: 'جمع',
  complete: 'تکمیل‌شده',
  completed: 'تکمیل‌شده',
  inProgress: 'در جریان',
  draft: 'پیش‌نویس',
  missingSupervisor: 'فاقد مربی',
  classesWithMentor: 'کلاس با مربی',
  classesWithoutMentor: 'کلاس بدون مربی',
  artTeachers: 'هنرآموز',
  masterCraftsmen: 'استادکار',
  gradeEntryCompleted: 'ورود نمره تکمیل‌شده',
  gradeEntryRemaining: 'ورود نمره مانده',
  totalStudents: 'جمع هنرجویان',
  totalClasses: 'کل کلاس‌ها',
  ready: 'آماده',
  incomplete: 'ناقص',
  supervisorAssigned: 'مربی تخصیص‌یافته',
  profiles: 'پروفایل‌ها',
  locked: 'قفل‌شده',
  submittedToRegion: 'در کارتابل منطقه',
  regionReturned: 'بازگشتی منطقه',
  certificatesIssued: 'گواهی صادرشده',
  certificatesRemaining: 'گواهی مانده',
  managerApproved: 'تأیید نهایی مدیر',
  pendingManagerReview: 'در دست مدیر',
  returnedToRoles: 'بازگشتی',
  passStudents: 'قبول',
  failStudents: 'مردود',
};

const SAMPLE_FA: Record<string, string> = {
  className: 'نام کلاس',
  school: 'مدرسه',
  province: 'استان',
  region: 'منطقه',
  major: 'رشته',
  grade: 'پایه',
  academicYear: 'سال تحصیلی',
  locationScope: 'محل اجرا',
  periodType: 'نوع دوره',
  status: 'وضعیت',
  classificationComplete: 'کلاس‌بندی تکمیل',
  classStaffStatus: 'وضعیت عوامل',
  studentCount: 'تعداد هنرجو',
  updatedAt: 'آخرین به‌روزرسانی',
  operationalClassId: 'شناسه کلاس',
  profileId: 'شناسه پروفایل',
  schoolName: 'مدرسه',
  courseTitle: 'دوره',
};

function faKey(key: string): string {
  return METRIC_FA[key] ?? SAMPLE_FA[key] ?? key;
}

function looseSheets(
  data: Record<string, unknown>,
  statusLabel?: (key: string) => string,
): ProSheet[] {
  const skip = new Set([
    'flowKey',
    'flowTitleFa',
    'generatedAt',
    'window',
    'filters',
    'timeBuckets',
    'byProvince',
    'byRegion',
    'bySchool',
    'provinceMap',
    'distributions',
    'sections',
    'meta',
    'geoBreakdown',
    'timeSeries',
    'locationScopeBreakdown',
    'statusDistribution',
  ]);
  const titles: Record<string, string> = {
    overview: 'نمای کلی',
    summary: 'جمع‌بندی عددی',
    statusFunnel: 'قیف وضعیت',
    f07Readiness: 'آمادگی مربی',
    samples: 'نمونه‌ها',
    personnel: 'ترکیب نیرو',
    hourCap: 'سقف ساعت',
    regionKartabl: 'کارتابل منطقه',
    supervisorBlockers: 'موانع مربی',
    managerKartabl: 'کارتابل مدیر',
    certificateCoverage: 'پوشش گواهی',
    passFail: 'قبولی و مردودی',
  };
  const sheets: ProSheet[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (skip.has(key) || value == null) continue;
    const title = titles[key] ?? faKey(key);
    if (Array.isArray(value)) {
      const objects = value.filter((row) => row && typeof row === 'object' && !Array.isArray(row)) as Array<Record<string, unknown>>;
      if (!objects.length) continue;
      const keys = [...new Set(objects.slice(0, 30).flatMap((row) => Object.keys(row)))].slice(0, 24);
      sheets.push({
        name: title,
        title,
        columns: keys.map((col) => ({
          header: faKey(col),
          key: col,
          kind: col.toLowerCase().includes('at') || col.toLowerCase().includes('date') ? 'datetime' : undefined,
          width: 22,
        })),
        rows: objects.slice(0, 500).map((row) => {
          const out: Record<string, CellValue> = {};
          for (const col of keys) {
            const cell = row[col];
            if (typeof cell === 'number' || typeof cell === 'string' || cell instanceof Date) out[col] = cell;
            else if (typeof cell === 'boolean') out[col] = cell ? 'بله' : 'خیر';
            else if (cell == null) out[col] = '';
            else out[col] = statusLabel?.(String(cell)) ?? '';
          }
          return out;
        }),
      });
      continue;
    }
    if (typeof value === 'object') {
      const items = flattenMetrics(value, '', statusLabel);
      if (items.length) sheets.push(metricsSheet(title, title, items));
    }
  }
  return sheets;
}

function flattenMetrics(value: unknown, prefix: string, statusLabel?: (key: string) => string): Metric[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const out: Metric[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const label = statusLabel && prefix.includes('وضعیت') ? statusLabel(key) : faKey(key);
    const full = prefix ? `${prefix} — ${label}` : label;
    if (typeof child === 'number' && Number.isFinite(child)) out.push({ label: full, value: child, kind: Number.isInteger(child) ? 'int' : 'decimal' });
    else if (typeof child === 'string') out.push({ label: full, value: child, kind: 'text' });
    else if (typeof child === 'boolean') out.push({ label: full, value: child ? 'بله' : 'خیر', kind: 'text' });
    else if (child && typeof child === 'object') out.push(...flattenMetrics(child, full, statusLabel));
  }
  return out;
}

function timeSheet(rows: Array<{ start: string; count: number }>, bucket: HqInternshipAnalyticsBucket | string, valueHeader: string): ProSheet {
  return {
    name: 'روند زمانی',
    title: `روند زمانی بر اساس ${bucketFa(String(bucket))}`,
    columns: [
      { header: 'شروع بازه', key: 'start', kind: 'datetime', width: 22 },
      { header: 'برچسب', key: 'label', kind: 'text', width: 28 },
      { header: valueHeader, key: 'count', kind: 'int', width: 16 },
      { header: 'تجمعی', key: 'cum', kind: 'formula', numFmt: '#,##0', formula: (r) => `SUM($C$3:C${r})` },
      {
        header: 'تغییر نسبت به بازهٔ قبل',
        key: 'delta',
        kind: 'formula',
        numFmt: '#,##0;[Red]-#,##0',
        formula: (r) => (r === 3 ? '0' : `C${r}-C${r - 1}`),
      },
      {
        header: 'درصد رشد',
        key: 'growth',
        kind: 'formula',
        numFmt: '0.0%;[Red]-0.0%',
        formula: (r) => (r === 3 ? '0' : `IF(N(C${r - 1})=0,0,(C${r}-C${r - 1})/C${r - 1})`),
      },
      {
        header: 'سهم از کل دوره',
        key: 'share',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (r) => `IF(SUM($C$3:$C$${rows.length + 2})=0,0,C${r}/SUM($C$3:$C$${rows.length + 2}))`,
      },
      {
        header: 'میانگین متحرک سه بازه',
        key: 'ma3',
        kind: 'formula',
        numFmt: '#,##0.0',
        formula: (r) => `AVERAGE(C${Math.max(3, r - 2)}:C${r})`,
      },
    ],
    rows: (() => {
      const total = rows.reduce((sum, row) => sum + row.count, 0);
      let cum = 0;
      return rows.map((row, index) => {
        cum += row.count;
        const prev = index ? rows[index - 1]!.count : row.count;
        const win = rows.slice(Math.max(0, index - 2), index + 1);
        return {
          start: row.start,
          label: formatInternshipAnalyticsTimeBucketLabel(row.start, (bucket as HqInternshipAnalyticsBucket) || 'week'),
          count: row.count,
          cum,
          delta: row.count - prev,
          growth: prev ? (row.count - prev) / prev : 0,
          share: total ? row.count / total : 0,
          ma3: win.reduce((sum, item) => sum + item.count, 0) / win.length,
        };
      });
    })(),
  };
}

type DashChart = Omit<ProChart, 'anchorSheet' | 'fromCol' | 'fromRow' | 'toCol' | 'toRow'>;

function namedCountChart(sheetName: string, title: string, kind: ProChart['kind'] = 'col'): DashChart {
  return {
    title,
    kind,
    dataSheet: sheetName,
    categoryKey: 'title',
    series: [{ key: 'count', title: 'تعداد' }],
    maxRows: kind === 'pie' ? 8 : 20,
  };
}

function progressDimLabels(row: Partial<SchoolMajorProgressRow>, filters?: OverviewFilters) {
  const periodType =
    row.periodType ||
    (filters?.periodType === 'summer' || filters?.periodType === 'during_year' ? filters.periodType : '');
  const locationScope =
    row.locationScope ||
    (filters?.locationScope === 'inside_school' || filters?.locationScope === 'outside_school'
      ? filters.locationScope
      : '');
  const grade =
    row.grade || (filters?.grade === '11' || filters?.grade === '12' ? filters.grade : '');
  return {
    periodTypeLabel:
      row.periodTypeLabel ||
      (periodType === 'summer' ? 'تابستان' : periodType === 'during_year' ? 'ضمن سال' : 'همه'),
    locationScopeLabel:
      row.locationScopeLabel ||
      (locationScope === 'inside_school' ? 'داخل' : locationScope === 'outside_school' ? 'خارج' : 'همه'),
    gradeLabel: row.gradeLabel || (grade === '11' ? 'یازدهم' : grade === '12' ? 'دوازدهم' : 'همه'),
  };
}

/** هویت → ابعاد فیلتر؛ فرایند جدا در PROGRESS_PROCESS_COLUMNS */
const PROGRESS_DIM_COLUMNS: ProColumn[] = [
  { header: 'استان', key: 'provinceName', kind: 'text', width: 18 },
  { header: 'منطقه', key: 'regionName', kind: 'text', width: 20 },
  { header: 'مدرسه', key: 'schoolName', kind: 'text', width: 28 },
  { header: 'جنسیت مدرسه', key: 'schoolGenderLabel', kind: 'text', width: 14 },
  { header: 'رشته', key: 'majorTitle', kind: 'text', width: 24 },
  { header: 'پایه', key: 'gradeLabel', kind: 'text', width: 12 },
  { header: 'نوع دوره', key: 'periodTypeLabel', kind: 'text', width: 12 },
  { header: 'محل دوره', key: 'locationScopeLabel', kind: 'text', width: 12 },
];

/** فرایند اصلی: ثبت محل → مجوز → کلاس‌بندی → نمره */
const PROGRESS_PROCESS_COLUMNS: ProColumn[] = [
  { header: 'تعداد دانش‌آموز', key: 'students', kind: 'int', width: 14 },
  { header: 'تعیین محل‌شده', key: 'placed', kind: 'int', width: 14 },
  { header: 'مجوز صادرشده', key: 'permitted', kind: 'int', width: 14 },
  { header: 'هنرجوی کلاس‌بندی‌شده', key: 'classified', kind: 'int', width: 20 },
  { header: 'هنرجوی دارای نمره', key: 'gradesRecorded', kind: 'int', width: 16 },
];

function buildSchoolMajorProgressSheet(
  schoolMajorRows: SchoolMajorProgressRow[],
  filters?: OverviewFilters,
): ProSheet {
  return {
    name: 'پیشرفت',
    title:
      'گزارش پیشرفت کارورزی — استان، منطقه، مدرسه و ابعاد دوره؛ سپس فرایند از تعیین محل تا هنرجوی دارای نمره',
    columns: [...PROGRESS_DIM_COLUMNS, ...PROGRESS_PROCESS_COLUMNS],
    rows: [...schoolMajorRows]
      .sort(
        (a, b) =>
          a.provinceName.localeCompare(b.provinceName, 'fa') ||
          a.regionName.localeCompare(b.regionName, 'fa') ||
          a.schoolName.localeCompare(b.schoolName, 'fa') ||
          a.majorTitle.localeCompare(b.majorTitle, 'fa') ||
          String(a.grade || '').localeCompare(String(b.grade || '')),
      )
      .map((row) => {
        const dims = progressDimLabels(row, filters);
        return {
          ...row,
          ...dims,
          schoolGenderLabel: row.schoolGenderLabel || '—',
          majorTitle: row.majorTitle || row.majorId || '—',
          provinceName: row.provinceName || '—',
          regionName: row.regionName || '—',
          schoolName: row.schoolName || '—',
        };
      }),
  };
}

/** خروجی فقط تیبل پیشرفت (ابعاد کامل در یک شیت) */
export async function downloadSchoolMajorProgressWorkbook(
  rows: SchoolMajorProgressRow[],
  filters?: OverviewFilters,
): Promise<void> {
  const sheet = buildSchoolMajorProgressSheet(rows, filters);
  if (!sheet.rows.length) {
    throw new Error('ردیفی برای خروجی اکسل نیست. ابتدا استان یا منطقه را انتخاب کنید.');
  }
  await downloadProfessionalWorkbook(`hq-internship-school-major-${ymd()}.xlsx`, {
    title: 'گزارش پیشرفت کارورزی — مدرسه و رشته',
    sheets: [sheet],
    charts: [],
  });
}

/** ترتیب فرایند در شیت‌های استان/منطقه/مدرسه: ثبت محل → مجوز → کلاس‌بندی → پروفایل نمره */
const PROGRESS_METRIC_COLUMNS: ProColumn[] = [
  { header: 'تعداد دانش‌آموز', key: 'students', kind: 'int', width: 14 },
  { header: 'تعیین محل‌شده', key: 'placed', kind: 'int', width: 14 },
  { header: 'مجوز صادرشده', key: 'permitsIssued', kind: 'int', width: 14 },
  { header: 'هنرجوی کلاس‌بندی‌شده', key: 'classified', kind: 'int', width: 20 },
  { header: 'پروفایل تأیید مدیر', key: 'gradesRecorded', kind: 'int', width: 16 },
];

function progressFilterDimCells(filters?: OverviewFilters) {
  const dims = progressDimLabels({}, filters);
  return {
    periodTypeLabel: dims.periodTypeLabel,
    locationScopeLabel: dims.locationScopeLabel,
    gradeLabel: dims.gradeLabel,
  };
}

function progressMetricCells(row: OverviewTerritoryRow) {
  return {
    students: row.students,
    placed: row.placed,
    permitsIssued: row.permitsIssued,
    classified: row.classified,
    gradesRecorded: row.gradesRecorded,
  };
}

/** تجمیع سطوح استان/منطقه/مدرسه از ردیف‌های مدرسه×رشته (سلسله‌مراتب یکپارچه) */
function territorySheetsFromSchoolMajors(rows: SchoolMajorProgressRow[]): {
  provinces: OverviewTerritoryRow[];
  regions: OverviewTerritoryRow[];
  schools: OverviewTerritoryRow[];
} {
  type Acc = OverviewTerritoryRow & { _key: string };
  const provinces = new Map<string, Acc>();
  const regions = new Map<string, Acc>();
  const schools = new Map<string, Acc>();

  const bump = (map: Map<string, Acc>, key: string, base: Omit<Acc, '_key' | 'classes' | 'students' | 'placed' | 'classified' | 'permitsIssued' | 'gradesRecorded'> & Partial<Acc>, row: SchoolMajorProgressRow) => {
    const prev = map.get(key);
    if (prev) {
      prev.students += row.students;
      prev.placed += row.placed;
      prev.classified += row.classified;
      prev.permitsIssued += row.permitted;
      prev.gradesRecorded += row.gradesRecorded;
      return;
    }
    map.set(key, {
      _key: key,
      id: key,
      name: base.name || '—',
      path: base.path || key,
      parentPath: base.parentPath,
      classes: 0,
      students: row.students,
      placed: row.placed,
      classified: row.classified,
      permitsIssued: row.permitted,
      gradesRecorded: row.gradesRecorded,
    });
  };

  for (const row of rows) {
    const provinceKey = row.provincePath || row.provinceName || '—';
    const regionKey = row.regionPath || `${provinceKey}|${row.regionName}` || '—';
    const schoolKey = row.schoolPath || `${regionKey}|${row.schoolName}` || '—';
    bump(
      provinces,
      provinceKey,
      { id: provinceKey, name: row.provinceName || provinceKey, path: row.provincePath || provinceKey },
      row,
    );
    bump(
      regions,
      regionKey,
      {
        id: regionKey,
        name: row.regionName || regionKey,
        path: row.regionPath || regionKey,
        parentPath: row.provincePath || undefined,
      },
      row,
    );
    bump(
      schools,
      schoolKey,
      {
        id: schoolKey,
        name: row.schoolName || schoolKey,
        path: row.schoolPath || schoolKey,
        parentPath: row.regionPath || row.provincePath || undefined,
      },
      row,
    );
  }

  const strip = (m: Map<string, Acc>) => [...m.values()].map(({ _key: _k, ...rest }) => rest);
  return { provinces: strip(provinces), regions: strip(regions), schools: strip(schools) };
}

/** خروجی سلسله‌مراتبی تیبل پیشرفت: شیت تخت ابعاد کامل + شیت‌های استان/منطقه/مدرسه */
export async function downloadOverviewProgressHierarchyWorkbook(input: {
  provinces: OverviewTerritoryRow[];
  regions: OverviewTerritoryRow[];
  schools: OverviewTerritoryRow[];
  schoolMajorRows?: SchoolMajorProgressRow[];
  filters?: OverviewFilters;
  /** جنسیت مدرسه به‌ازای path — برای شیت مدرسه */
  schoolGenderByPath?: Record<string, string>;
}): Promise<void> {
  const schoolMajorRows = input.schoolMajorRows || [];
  const filterDims = progressFilterDimCells(input.filters);
  const fromMajors = schoolMajorRows.length ? territorySheetsFromSchoolMajors(schoolMajorRows) : null;

  // اگر ردیف مدرسه×رشته داریم، سطوح والد را از همان می‌سازیم تا سلسله‌مراتب یکدست باشد
  const provinces = fromMajors?.provinces.length ? fromMajors.provinces : input.provinces || [];
  const regions = fromMajors?.regions.length ? fromMajors.regions : input.regions || [];
  const schools = fromMajors?.schools.length ? fromMajors.schools : input.schools || [];

  const provinceTitle = (path?: string, parentPath?: string) =>
    longestOrgAncestor(provinces, path, (row) => row.path)?.name ||
    longestOrgAncestor(provinces, parentPath, (row) => row.path)?.name ||
    provinces.find((row) => isOrgDescendant(path, row.path) || isOrgDescendant(parentPath, row.path))?.name ||
    catalogProvinceName(parentPath || path) ||
    '—';

  const regionTitle = (path?: string, parentPath?: string) =>
    regions.find((row) => isOrgPathEqual(row.path, parentPath) || isOrgPathEqual(row.path, path))?.name ||
    longestOrgAncestor(regions, path, (row) => row.path)?.name ||
    longestOrgAncestor(regions, parentPath, (row) => row.path)?.name ||
    '—';

  const genderForSchool = (path: string, name: string) => {
    if (input.schoolGenderByPath?.[path]) return input.schoolGenderByPath[path];
    const fromMajor = schoolMajorRows.find((r) => r.schoolPath === path || r.schoolName === name);
    return fromMajor?.schoolGenderLabel || '—';
  };

  const sheets: ProSheet[] = [];

  // شیت اصلی تخت با همه ابعاد درخواستی
  if (schoolMajorRows.length) {
    sheets.push(buildSchoolMajorProgressSheet(schoolMajorRows, input.filters));
  }

  if (provinces.length) {
    sheets.push({
      name: 'استان',
      title: 'پیشرفت کارورزی به تفکیک استان',
      columns: [
        { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
        { header: 'استان', key: 'name', kind: 'text', width: 28 },
        { header: 'منطقه', key: 'region', kind: 'text', width: 14 },
        { header: 'پایه', key: 'gradeLabel', kind: 'text', width: 12 },
        { header: 'نوع دوره', key: 'periodTypeLabel', kind: 'text', width: 12 },
        { header: 'محل دوره', key: 'locationScopeLabel', kind: 'text', width: 12 },
        ...PROGRESS_METRIC_COLUMNS,
      ],
      rows: [...provinces]
        .sort((a, b) => a.name.localeCompare(b.name, 'fa'))
        .map((row, index) => ({
          idx: index + 1,
          name: row.name,
          region: '—',
          ...filterDims,
          ...progressMetricCells(row),
        })),
    });
  }

  if (regions.length) {
    sheets.push({
      name: 'منطقه',
      title: 'پیشرفت کارورزی به تفکیک منطقه — با استان والد',
      columns: [
        { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
        { header: 'استان', key: 'province', kind: 'text', width: 22 },
        { header: 'منطقه', key: 'name', kind: 'text', width: 28 },
        { header: 'پایه', key: 'gradeLabel', kind: 'text', width: 12 },
        { header: 'نوع دوره', key: 'periodTypeLabel', kind: 'text', width: 12 },
        { header: 'محل دوره', key: 'locationScopeLabel', kind: 'text', width: 12 },
        ...PROGRESS_METRIC_COLUMNS,
      ],
      rows: [...regions]
        .sort(
          (a, b) =>
            provinceTitle(a.path, a.parentPath).localeCompare(provinceTitle(b.path, b.parentPath), 'fa') ||
            a.name.localeCompare(b.name, 'fa'),
        )
        .map((row, index) => ({
          idx: index + 1,
          province: provinceTitle(row.path, row.parentPath),
          name: row.name,
          ...filterDims,
          ...progressMetricCells(row),
        })),
    });
  }

  if (schools.length) {
    sheets.push({
      name: 'مدرسه',
      title: 'پیشرفت کارورزی به تفکیک مدرسه — با استان، منطقه و جنسیت',
      columns: [
        { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
        { header: 'استان', key: 'province', kind: 'text', width: 22 },
        { header: 'منطقه', key: 'region', kind: 'text', width: 22 },
        { header: 'مدرسه', key: 'name', kind: 'text', width: 28 },
        { header: 'جنسیت مدرسه', key: 'gender', kind: 'text', width: 14 },
        { header: 'پایه', key: 'gradeLabel', kind: 'text', width: 12 },
        { header: 'نوع دوره', key: 'periodTypeLabel', kind: 'text', width: 12 },
        { header: 'محل دوره', key: 'locationScopeLabel', kind: 'text', width: 12 },
        ...PROGRESS_METRIC_COLUMNS,
      ],
      rows: [...schools]
        .sort(
          (a, b) =>
            provinceTitle(a.path, a.parentPath).localeCompare(provinceTitle(b.path, b.parentPath), 'fa') ||
            regionTitle(a.path, a.parentPath).localeCompare(regionTitle(b.path, b.parentPath), 'fa') ||
            a.name.localeCompare(b.name, 'fa'),
        )
        .map((row, index) => ({
          idx: index + 1,
          province: provinceTitle(row.path, row.parentPath),
          region: regionTitle(row.path, row.parentPath),
          name: row.name,
          gender: genderForSchool(row.path, row.name),
          ...filterDims,
          ...progressMetricCells(row),
        })),
    });
  }

  if (!sheets.length) {
    throw new Error('ردیفی برای خروجی اکسل نیست.');
  }

  await downloadProfessionalWorkbook(`hq-internship-progress-hierarchy-${ymd()}.xlsx`, {
    title: 'گزارش پیشرفت کارورزی — سلسله‌مراتب استان تا رشته',
    sheets,
    charts: [],
  });
}

export async function downloadOverviewAnalyticsWorkbook(
  data: OverviewDashboardData,
  filters: OverviewFilters,
  options?: { schoolMajorRows?: SchoolMajorProgressRow[] },
): Promise<void> {
  const findName = (rows: OverviewTerritoryRow[], path: string) => rows.find((row) => row.path === path)?.name || path;
  const provinceInitial = filters.provincePath ? findName(data.detailTables.province, filters.provincePath) : '';
  const regionInitial = filters.regionPath ? findName(data.detailTables.region, filters.regionPath) : '';
  const schoolInitial = filters.schoolKey ? findName(data.detailTables.school, filters.schoolKey) : '';
  const overviewKpis = data.kpis.filter((kpi) => kpi.id !== 'schools');
  const scopeNotes = [
    { label: 'زمان تولید', value: data.generatedAt },
    { label: 'سطح قلمرو', value: data.scopeLevel === 'country' ? 'کشور' : data.scopeLevel === 'province' ? 'استان' : 'منطقه' },
    { label: 'سال تحصیلی', value: yearLabel(filters.academicYear) },
    { label: 'نوع دوره', value: labelOf(PERIOD_LABELS, filters.periodType) },
    { label: 'محل اجرا', value: labelOf(LOCATION_LABELS, filters.locationScope) },
    { label: 'جنسیت', value: labelOf(STUDENT_GENDER_LABELS, filters.studentGender) },
    { label: 'نوع مرکز', value: filters.orgType === 'private' ? 'خصوصی' : filters.orgType === 'governmental' ? 'دولتی' : 'همه' },
    { label: 'پایه', value: filters.grade ? `پایه ${filters.grade}` : 'همه' },
    { label: 'رشته', value: data.composition.majors.find((m) => m.key === filters.majorId)?.name || filters.majorId || 'همه' },
  ];

  const kpis = metricsSheet(
    'شاخص‌ها',
    'شاخص‌های گزارش جامع',
    overviewKpis.map((kpi) => ({ label: kpi.label, value: kpi.value, kind: kpi.format === 'percent' ? 'percent' : 'int' })),
  );
  const processes: ProSheet = {
    name: 'فرایندها',
    title: 'وضعیت فرایندهای دوره',
    columns: [
      { header: 'فرایند', key: 'label', kind: 'text', width: 28 },
      { header: 'تکمیل‌شده', key: 'completed', kind: 'int' },
      { header: 'ناتمام', key: 'incomplete', kind: 'int' },
      { header: 'جمع', key: 'total', kind: 'int' },
      { header: 'درصد تکمیل', key: 'pct', kind: 'formula', formula: percentFormula(4, 2) },
    ],
    rows: data.processes.map((row) => ({
      label: row.label,
      completed: row.completed,
      incomplete: row.incomplete,
      total: row.total,
    })),
  };
  const sidaBase = data.sidaGradeExport?.baseStudents ?? 0;
  const sidaGradeExport: ProSheet = {
    name: 'سیدا نمره',
    title: 'وضعیت ارسال نمرات به سیدا — شمارش هنرجو (پایه: انتخاب واحد / کلاس‌بندی‌شده)',
    columns: [
      { header: 'وضعیت', key: 'label', kind: 'text', width: 28 },
      { header: 'تعداد هنرجو', key: 'count', kind: 'int' },
      { header: 'پایه', key: 'base', kind: 'int' },
      { header: 'درصد از پایه', key: 'pct', kind: 'formula', formula: percentFormula(3, 2) },
    ],
    rows: [
      { label: 'ارسال‌شده به سیدا', count: data.sidaGradeExport?.sent ?? 0, base: sidaBase },
      { label: 'ناموفق در سیدا', count: data.sidaGradeExport?.failed ?? 0, base: sidaBase },
      { label: 'هنوز ارسال نشده', count: data.sidaGradeExport?.awaiting ?? 0, base: sidaBase },
    ],
  };
  // ستون‌ها: نام، مسیر، کلاس‌ها، هنرجو، تعیین محل، مجوز، کلاس‌بندی، نمره
  const geoColumns = (nameHeader: string, extraDims = 0): ProColumn[] => [
    { header: nameHeader, key: 'name', kind: 'text', width: 28 },
    { header: 'مسیر', key: 'path', kind: 'text', width: 22 },
    { header: 'کلاس‌ها', key: 'classes', kind: 'int' },
    { header: 'هنرجویان', key: 'students', kind: 'int' },
    { header: 'تعیین محل‌شده', key: 'placed', kind: 'int' },
    { header: 'مجوز صادرشده', key: 'permitsIssued', kind: 'int' },
    { header: 'کلاس‌بندی‌شده', key: 'classified', kind: 'int' },
    { header: 'پروفایل تأیید مدیر', key: 'gradesRecorded', kind: 'int' },
    { header: 'درصد تعیین محل', key: 'placedPct', kind: 'formula', formula: percentFormula(4 + extraDims, 5 + extraDims) },
    { header: 'درصد مجوز', key: 'permitPct', kind: 'formula', formula: percentFormula(4 + extraDims, 6 + extraDims) },
    { header: 'درصد کلاس‌بندی', key: 'classPct', kind: 'formula', formula: percentFormula(4 + extraDims, 7 + extraDims) },
  ];
  const overviewProvinceName = (path?: string, parentPath?: string) =>
    longestOrgAncestor(data.detailTables.province, path, (row) => row.path)?.name ||
    longestOrgAncestor(data.detailTables.province, parentPath, (row) => row.path)?.name ||
    data.detailTables.province.find((row) => isOrgDescendant(path, row.path) || isOrgDescendant(parentPath, row.path))?.name ||
    catalogProvinceName(parentPath || path) ||
    '—';
  const overviewRegionName = (path?: string, parentPath?: string) =>
    data.detailTables.region.find((row) => isOrgPathEqual(row.path, parentPath) || isOrgPathEqual(row.path, path))?.name ||
    longestOrgAncestor(data.detailTables.region, path, (row) => row.path)?.name ||
    longestOrgAncestor(data.detailTables.region, parentPath, (row) => row.path)?.name ||
    '—';
  const geoSheet = (name: string, title: string, nameHeader: string, rows: OverviewTerritoryRow[]): ProSheet => ({
    name,
    title,
    columns: geoColumns(nameHeader),
    rows: [...rows].sort((a, b) => b.students - a.students).map((row) => ({ ...row })),
  });
  const comp = (name: string, title: string, rows: Array<{ name: string; value: number }>) =>
    countSheet(name, title, rows.map((row) => ({ title: row.name, count: row.value })));
  const gender = comp('جنسیت', 'ترکیب جنسیت هنرجویان', data.composition.gender);
  const org = comp('نوع مرکز', 'ترکیب نوع مرکز', data.composition.orgType.map((row) => ({ name: row.key === 'private' ? 'خصوصی' : row.key === 'governmental' ? 'دولتی' : row.name, value: row.value })));
  const location = comp('محل اجرا', 'داخل یا خارج هنرستان', data.composition.locationScope);
  const period = comp('نوع دوره', 'ضمن سال یا تابستان', data.composition.periodType);
  const majors = comp('رشته‌ها', 'توزیع دانش‌آموزان بر اساس رشته', data.composition.majors.map((row) => ({ name: row.code ? `${row.name} (${row.code})` : row.name, value: row.value })));
  const artTeacherMajors = comp(
    'هنرآموز-رشته',
    'توزیع هنرآموز بر اساس رشته',
    (data.composition.artTeacherMajors || []).map((row) => ({
      name: row.code ? `${row.name} (${row.code})` : row.name,
      value: row.value,
    })),
  );
  const eduStaffByKey = new Map<
    string,
    { major: string; code: string; personnel: number; students: number }
  >();
  for (const row of data.composition.majors || []) {
    const key = String(row.key || '').trim();
    if (!key) continue;
    eduStaffByKey.set(key, {
      major: row.name,
      code: row.code || key,
      personnel: 0,
      students: Number(row.value) || 0,
    });
  }
  for (const row of data.composition.artTeacherMajors || []) {
    const key = String(row.key || '').trim();
    if (!key) continue;
    const prev = eduStaffByKey.get(key);
    if (prev) {
      prev.personnel = Number(row.value) || 0;
    } else {
      eduStaffByKey.set(key, {
        major: row.name,
        code: row.code || key,
        personnel: Number(row.value) || 0,
        students: 0,
      });
    }
  }
  const educationalStaff: ProSheet = {
    name: 'عوامل آموزشی',
    title: 'گزارش عوامل آموزشی به تفکیک رشته — تعداد پرسنل و دانش‌آموز',
    columns: [
      { header: 'رشته', key: 'major', kind: 'text', width: 28 },
      { header: 'کد رشته', key: 'code', kind: 'text', width: 14 },
      { header: 'تعداد پرسنل', key: 'personnel', kind: 'int' },
      { header: 'تعداد دانش‌آموز', key: 'students', kind: 'int' },
    ],
    rows: [...eduStaffByKey.values()]
      .filter((row) => row.personnel > 0 || row.students > 0)
      .sort((a, b) => b.personnel - a.personnel || b.students - a.students),
  };
  const province = geoSheet('استان', 'تفکیک استان', 'استان', data.detailTables.province);
  const region: ProSheet = {
    name: 'منطقه',
    title: 'تفکیک منطقه — استان از مسیر سازمانی والد است نه از پیشوند متنی',
    columns: [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      ...geoColumns('منطقه', 1),
    ],
    rows: [...data.detailTables.region]
      .sort((a, b) => b.students - a.students)
      .map((row) => ({
        province: overviewProvinceName(row.path, row.parentPath),
        ...row,
      })),
  };
  const school: ProSheet = {
    name: 'مدرسه',
    title: 'تفکیک مدرسه — استان و منطقه از سلسله‌مراتب مسیر سازمانی پر شده‌اند',
    columns: [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      { header: 'منطقه', key: 'region', kind: 'text', width: 22 },
      ...geoColumns('مدرسه', 2),
    ],
    rows: [...data.detailTables.school]
      .sort((a, b) => b.students - a.students)
      .map((row) => ({
        province: overviewProvinceName(row.path, row.parentPath),
        region: overviewRegionName(row.path, row.parentPath),
        ...row,
      })),
  };
  const schoolMajor = buildSchoolMajorProgressSheet(options?.schoolMajorRows || [], filters);
  const geoSpecs: Analysis[] = [
    { kind: 'rate', header: 'درصد مجوز صادرشده', part: 'permitsIssued', total: 'students' },
    { kind: 'rate', header: 'نسبت تأیید مدیر به هنرجو', part: 'gradesRecorded', total: 'students' },
    { kind: 'rate', header: 'نسبت تأیید مدیر به تعیین محل', part: 'gradesRecorded', total: 'placed' },
    { kind: 'ratio', header: 'هنرجو در هر کلاس', part: 'students', total: 'classes' },
    { kind: 'share', header: 'سهم از کل هنرجویان', part: 'students' },
    { kind: 'share', header: 'سهم از کل مجوزها', part: 'permitsIssued' },
    { kind: 'rank', header: 'رتبهٔ هنرجو', part: 'students' },
    { kind: 'rank', header: 'رتبهٔ تعیین محل', part: 'placed' },
    { kind: 'rank', header: 'رتبهٔ مجوز', part: 'permitsIssued' },
  ];
  addAnalysis(province, geoSpecs);
  addAnalysis(region, geoSpecs);
  addAnalysis(school, geoSpecs);
  const remainSpecs = [
    { header: 'بدون تعیین محل', total: 'students', part: 'placed' },
    { header: 'بدون مجوز', total: 'students', part: 'permitsIssued' },
    { header: 'بدون کلاس‌بندی', total: 'students', part: 'classified' },
    { header: 'شکاف هنرجو نسبت به تأیید مدیر', total: 'students', part: 'gradesRecorded' },
  ];
  addRemain(province, remainSpecs);
  addRemain(region, remainSpecs);
  addRemain(school, remainSpecs);
  addAnalysis(processes, [
    { kind: 'rate', header: 'درصد ناتمام', part: 'incomplete', total: 'total' },
    { kind: 'rank', header: 'رتبهٔ تکمیل', part: 'completed' },
  ]);
  const funnel = addAnalysis(
    {
      name: 'قیف فرایند',
      title: 'قیف از ثبت تا تأیید مدیر نمره — هر مرحله نسبت به مرحلهٔ قبل و نسبت به کل',
      columns: [
        { header: 'مرحله', key: 'title', kind: 'text', width: 28 },
        { header: 'تعداد', key: 'count', kind: 'int' },
        { header: 'کل هنرجو', key: 'base', kind: 'int' },
        { header: 'مرحلهٔ قبل', key: 'prev', kind: 'int' },
      ],
      rows: (() => {
        const sum = (key: keyof OverviewTerritoryRow) =>
          data.detailTables.province.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);
        const steps: Array<[string, number]> = [
          ['هنرجویان', sum('students')],
          ['تعیین محل‌شده', sum('placed')],
          ['مجوز صادرشده', sum('permitsIssued')],
          ['کلاس‌بندی‌شده', sum('classified')],
          ['پروفایل تأیید مدیر', sum('gradesRecorded')],
        ];
        const base = steps[0]![1];
        return steps.map(([title, count], index) => ({ title, count, base, prev: index ? steps[index - 1]![1] : count }));
      })(),
    },
    [
      { kind: 'rate', header: 'درصد از کل', part: 'count', total: 'base' },
      { kind: 'rate', header: 'درصد از مرحلهٔ قبل', part: 'count', total: 'prev' },
    ],
  );
  const fact = school.rows.length ? school : region.rows.length ? region : province;
  const live = installTerritoryFilters({
    fact,
    fields: territoryFields(fact, { province: provinceInitial, region: regionInitial, school: schoolInitial }),
    scopeNotes,
  });
  const students = live.cached('students');
  const placed = live.cached('placed');
  const dashboard = mixedMetricsSheet('داشبورد', `گزارش جامع دوره کارورزی — ${NOTE}`, [
    { label: 'هنرجویان', value: students, kind: 'int', formula: live.sumFormula('students') },
    { label: 'تعیین محل‌شده', value: placed, kind: 'int', formula: live.sumFormula('placed') },
    { label: 'درصد تعیین محل', value: students ? (100 * placed) / students : 0, kind: 'percent', formula: 'IF(B3=0,0,B4/B3)' },
    { label: 'مجوز صادرشده', value: live.cached('permitsIssued'), kind: 'int', formula: live.sumFormula('permitsIssued') },
    { label: 'کلاس‌بندی‌شده', value: live.cached('classified'), kind: 'int', formula: live.sumFormula('classified') },
    { label: 'پروفایل تأیید مدیر', value: live.cached('gradesRecorded'), kind: 'int', formula: live.sumFormula('gradesRecorded') },
    { label: 'درصد مجوز صادرشده', value: students ? (100 * live.cached('permitsIssued')) / students : 0, kind: 'percent', formula: 'IF(B3=0,0,B6/B3)' },
    { label: 'درصد کلاس‌بندی', value: students ? (100 * live.cached('classified')) / students : 0, kind: 'percent', formula: 'IF(B3=0,0,B7/B3)' },
    { label: 'نسبت تأیید مدیر به هنرجو', value: students ? (100 * live.cached('gradesRecorded')) / students : 0, kind: 'percent', formula: 'IF(B3=0,0,B8/B3)' },
    { label: 'کلاس‌ها', value: live.cached('classes'), kind: 'int', formula: live.sumFormula('classes') },
    { label: 'میانگین هنرجو در هر کلاس', value: 0, kind: 'decimal', formula: 'IF(B12=0,0,B3/B12)' },
    { label: 'هنرجوی بدون محل', value: students - placed, kind: 'int', formula: 'B3-B4' },
    ...overviewKpis.map((kpi) => ({
      label: `${kpi.label} (محدودهٔ دریافت)`,
      value: kpi.value,
      kind: (kpi.format === 'percent' ? 'percent' : 'int') as ColumnKind,
    })),
  ]);
  const attention = attentionSheet(
    school.rows.length ? school.rows : region.rows.length ? region.rows : province.rows,
    school.rows.length
      ? [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'region' },
          { header: 'مدرسه', key: 'name' },
        ]
      : region.rows.length
        ? [
            { header: 'استان', key: 'province' },
            { header: 'منطقه', key: 'name' },
          ]
        : [{ header: 'استان', key: 'name' }],
    [
      { header: 'هنرجویان', key: 'students' },
      { header: 'تعیین محل', key: 'placed' },
      { header: 'مجوز', key: 'permitsIssued' },
      { header: 'کلاس‌بندی', key: 'classified' },
      { header: 'تأیید مدیر', key: 'gradesRecorded' },
    ],
    [
      { reason: 'هنرجو دارد ولی تعیین محل نشده', test: (row) => metricNumber(row, 'students') > 0 && metricNumber(row, 'placed') === 0 },
      { reason: 'هنرجو دارد ولی مجوز صادر نشده', test: (row) => metricNumber(row, 'students') > 0 && metricNumber(row, 'permitsIssued') === 0 },
      { reason: 'تعیین محل شده ولی کلاس‌بندی نشده', test: (row) => metricNumber(row, 'placed') > 0 && metricNumber(row, 'classified') === 0 },
      { reason: 'هنرجو دارد ولی پروفایل تأیید مدیر ندارد', test: (row) => metricNumber(row, 'students') > 0 && metricNumber(row, 'gradesRecorded') === 0 },
    ],
  );
  const notes = notesSheet([
    ...data.notes,
    'برگهٔ فیلتر استان → منطقه → مدرسه را آبشاری محدود می‌کند؛ فیلتر سرستون هر جدول هم همان لحظه ردیف را پنهان می‌کند.',
  ]);
  const sheets = [
    dashboard,
    ...live.sheets,
    attention,
    kpis,
    processes,
    sidaGradeExport,
    funnel,
    province,
    region,
    school,
    schoolMajor,
    gender,
    org,
    location,
    period,
    majors,
    artTeacherMajors,
    educationalStaff,
    notes,
  ].filter(keepSheet);
  const charts = placeDashboardCharts(
    [
      { title: 'وضعیت فرایندها', kind: 'col' as const, dataSheet: 'فرایندها', categoryKey: 'label', series: [{ key: 'completed', title: 'تکمیل‌شده' }, { key: 'incomplete', title: 'ناتمام' }] },
      { title: 'ارسال نمرات به سیدا', kind: 'col' as const, dataSheet: 'سیدا نمره', categoryKey: 'label', series: [{ key: 'count', title: 'هنرجو' }] },
      { title: 'قیف از ثبت تا تأیید مدیر نمره', kind: 'bar' as const, dataSheet: 'قیف فرایند', categoryKey: 'title', series: [{ key: 'count', title: 'تعداد' }] },
      { title: 'استان‌ها — هنرجو، محل، مجوز، تأیید مدیر', kind: 'col' as const, dataSheet: 'استان', categoryKey: 'name', series: [{ key: 'students', title: 'هنرجو' }, { key: 'placed', title: 'تعیین محل' }, { key: 'permitsIssued', title: 'مجوز' }, { key: 'gradesRecorded', title: 'تأیید مدیر' }], maxRows: 31 },
      { title: '۲۰ مدرسهٔ اول از نظر هنرجو', kind: 'bar' as const, dataSheet: 'مدرسه', categoryKey: 'name', series: [{ key: 'students', title: 'هنرجو' }, { key: 'placed', title: 'تعیین محل' }], maxRows: 20 },
      namedCountChart('جنسیت', 'ترکیب جنسیت', 'pie'),
      namedCountChart('نوع مرکز', 'نوع مرکز', 'pie'),
      namedCountChart('محل اجرا', 'محل اجرا', 'pie'),
      namedCountChart('نوع دوره', 'نوع دوره', 'pie'),
      namedCountChart('رشته‌ها', 'رشته‌ها', 'bar'),
    ].filter((chart) => sheets.some((sheet) => sheet.name === chart.dataSheet && sheet.rows.length > 0)),
  );
  await downloadProfessionalWorkbook(`hq-internship-overview-${ymd()}.xlsx`, { title: 'گزارش جامع دوره کارورزی', sheets, charts });
}

function enrichPermitHierarchy(
  provinces: HqInternshipAnalyticsByProvinceRow[],
  regions: HqInternshipAnalyticsByRegionRow[],
  schools: HqInternshipAnalyticsBySchoolRow[],
): { regions: HqInternshipAnalyticsByRegionRow[]; schools: HqInternshipAnalyticsBySchoolRow[] } {
  const provinceOf = (path?: string | null, fallback?: string | null) =>
    provinces.find((row) => isOrgPathEqual(row.provincePath, path) || isOrgPathEqual(row.provincePath, fallback)) ||
    longestOrgAncestor(provinces, path, (row) => row.provincePath) ||
    longestOrgAncestor(provinces, fallback, (row) => row.provincePath);
  const regionOf = (path?: string | null, fallback?: string | null) =>
    regions.find((row) => isOrgPathEqual(row.regionPath, path) || isOrgPathEqual(row.regionPath, fallback)) ||
    longestOrgAncestor(regions, path, (row) => row.regionPath) ||
    longestOrgAncestor(regions, fallback, (row) => row.regionPath);
  const nextRegions = regions.map((row) => {
    const parent = provinceOf(row.provincePath, row.regionPath);
    return {
      ...row,
      provincePath: row.provincePath || parent?.provincePath || '',
      provinceName: row.provinceName || parent?.provinceName || null,
      provinceLocalId: row.provinceLocalId || parent?.provinceLocalId || null,
    };
  });
  const nextSchools = schools.map((row) => {
    const region = regionOf(row.regionPath, row.schoolKey);
    const parent = provinceOf(row.provincePath || region?.provincePath, row.schoolKey || row.regionPath);
    return {
      ...row,
      provincePath: row.provincePath || region?.provincePath || parent?.provincePath || '',
      provinceName: row.provinceName || region?.provinceName || parent?.provinceName || null,
      provinceLocalId: row.provinceLocalId || region?.provinceLocalId || parent?.provinceLocalId || null,
      regionPath: row.regionPath || region?.regionPath || '',
      regionName: row.regionName || region?.regionName || null,
      regionLocalId: row.regionLocalId || region?.regionLocalId || null,
    };
  });
  return { regions: nextRegions, schools: nextSchools };
}

function enrichLocationHierarchy(
  provinces: HqLocationAnalyticsByProvinceRow[],
  regions: HqLocationAnalyticsByRegionRow[],
  schools: HqLocationAnalyticsBySchoolRow[],
): { regions: HqLocationAnalyticsByRegionRow[]; schools: HqLocationAnalyticsBySchoolRow[] } {
  const provinceOf = (path?: string | null, fallback?: string | null) =>
    provinces.find((row) => isOrgPathEqual(row.provincePath, path) || isOrgPathEqual(row.provincePath, fallback)) ||
    longestOrgAncestor(provinces, path, (row) => row.provincePath) ||
    longestOrgAncestor(provinces, fallback, (row) => row.provincePath);
  const regionOf = (path?: string | null, fallback?: string | null) =>
    regions.find((row) => isOrgPathEqual(row.regionPath, path) || isOrgPathEqual(row.regionPath, fallback)) ||
    longestOrgAncestor(regions, path, (row) => row.regionPath) ||
    longestOrgAncestor(regions, fallback, (row) => row.regionPath);
  const nextRegions = regions.map((row) => {
    const parent = provinceOf(row.provincePath, row.regionPath);
    return {
      ...row,
      provincePath: row.provincePath || parent?.provincePath || '',
      provinceName: row.provinceName || parent?.provinceName || null,
    };
  });
  const nextSchools = schools.map((row) => {
    const region = regionOf(row.regionPath, row.schoolKey);
    const parent = provinceOf(row.provincePath || region?.provincePath, row.schoolKey || row.regionPath);
    return {
      ...row,
      provincePath: row.provincePath || region?.provincePath || parent?.provincePath || '',
      provinceName: row.provinceName || region?.provinceName || parent?.provinceName || null,
      regionPath: row.regionPath || region?.regionPath || '',
      regionName: row.regionName || region?.regionName || null,
    };
  });
  return { regions: nextRegions, schools: nextSchools };
}

function permitProvinceSheet(rows: HqInternshipAnalyticsByProvinceRow[]): ProSheet {
  return {
    name: 'استان',
    title: 'مجوز به تفکیک استان',
    columns: [
      ...territoryBaseColumns('استان', 'کد واحد'),
      { header: 'درخواست مجوز', key: 'permitRequests', kind: 'int' },
      { header: 'مجوز صادرشده', key: 'issued', kind: 'int' },
      { header: 'درصد صدور', key: 'issuedPct', kind: 'formula', formula: percentFormula(3, 4) },
      { header: 'رد شده', key: 'rejected', kind: 'int' },
      { header: 'اصلاح مدیر', key: 'managerPending', kind: 'int' },
      { header: 'بررسی منطقه', key: 'regionReview', kind: 'int' },
      { header: 'بررسی استان', key: 'provinceReview', kind: 'int' },
      { header: 'بررسی ستاد', key: 'hqReview', kind: 'int' },
      { header: 'سایر مراحل', key: 'workflowOther', kind: 'int' },
      { header: 'در گردش‌کار', key: 'inWorkflow', kind: 'int' },
      { header: 'پایه یازدهم', key: 'grade11', kind: 'int' },
      { header: 'صادر یازدهم', key: 'grade11Issued', kind: 'int' },
      { header: 'رد یازدهم', key: 'grade11Rejected', kind: 'int' },
      { header: 'پایه دوازدهم', key: 'grade12', kind: 'int' },
      { header: 'صادر دوازدهم', key: 'grade12Issued', kind: 'int' },
      { header: 'رد دوازدهم', key: 'grade12Rejected', kind: 'int' },
    ],
    rows: [...rows]
      .sort((a, b) => b.permitRequests - a.permitRequests)
      .map((row) => ({
        name: displayTerritory(row.provinceName, row.provincePath),
        code: formatOrganUnitCode(row.provinceLocalId) ?? '',
        permitRequests: row.permitRequests,
        issued: row.issued,
        rejected: row.rejected,
        managerPending: row.managerPending,
        regionReview: row.regionReview,
        provinceReview: row.provinceReview,
        hqReview: row.hqReview,
        workflowOther: row.workflowOther,
        inWorkflow: row.inWorkflow,
        grade11: row.grade11,
        grade11Issued: row.grade11Issued,
        grade11Rejected: row.grade11Rejected,
        grade12: row.grade12,
        grade12Issued: row.grade12Issued,
        grade12Rejected: row.grade12Rejected,
      })),
  };
}

function permitRegionSheet(rows: HqInternshipAnalyticsByRegionRow[]): ProSheet {
  return {
    name: 'منطقه',
    title: 'مجوز به تفکیک منطقه',
    columns: [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      { header: 'کد استان', key: 'provinceCode', kind: 'text' },
      { header: 'منطقه', key: 'name', kind: 'text', width: 24 },
      { header: 'کد منطقه', key: 'code', kind: 'text' },
      { header: 'درخواست مجوز', key: 'permitRequests', kind: 'int' },
      { header: 'مجوز صادرشده', key: 'issued', kind: 'int' },
      { header: 'درصد صدور', key: 'issuedPct', kind: 'formula', formula: percentFormula(5, 6) },
      { header: 'رد شده', key: 'rejected', kind: 'int' },
      { header: 'اصلاح مدیر', key: 'managerPending', kind: 'int' },
      { header: 'بررسی منطقه', key: 'regionReview', kind: 'int' },
      { header: 'بررسی استان', key: 'provinceReview', kind: 'int' },
      { header: 'بررسی ستاد', key: 'hqReview', kind: 'int' },
      { header: 'سایر مراحل', key: 'workflowOther', kind: 'int' },
      { header: 'در گردش‌کار', key: 'inWorkflow', kind: 'int' },
    ],
    rows: [...rows]
      .sort((a, b) => b.permitRequests - a.permitRequests)
      .map((row) => ({
        province: displayTerritory(row.provinceName, row.provincePath ?? undefined),
        provinceCode: formatOrganUnitCode(row.provinceLocalId) ?? '',
        name: displayTerritory(row.regionName, row.regionPath),
        code: formatOrganUnitCode(row.regionLocalId) ?? '',
        permitRequests: row.permitRequests,
        issued: row.issued,
        rejected: row.rejected,
        managerPending: row.managerPending,
        regionReview: row.regionReview,
        provinceReview: row.provinceReview,
        hqReview: row.hqReview,
        workflowOther: row.workflowOther,
        inWorkflow: row.inWorkflow,
      })),
  };
}

function permitSchoolSheet(rows: HqInternshipAnalyticsBySchoolRow[]): ProSheet {
  return {
    name: 'مدرسه',
    title: 'مجوز به تفکیک مدرسه',
    columns: [
      { header: 'استان', key: 'province', kind: 'text', width: 20 },
      { header: 'منطقه', key: 'region', kind: 'text', width: 20 },
      { header: 'مدرسه', key: 'name', kind: 'text', width: 28 },
      { header: 'کد مدرسه', key: 'code', kind: 'text' },
      { header: 'درخواست مجوز', key: 'permitRequests', kind: 'int' },
      { header: 'مجوز صادرشده', key: 'issued', kind: 'int' },
      { header: 'درصد صدور', key: 'issuedPct', kind: 'formula', formula: percentFormula(5, 6) },
      { header: 'رد شده', key: 'rejected', kind: 'int' },
      { header: 'اصلاح مدیر', key: 'managerPending', kind: 'int' },
      { header: 'بررسی منطقه', key: 'regionReview', kind: 'int' },
      { header: 'بررسی استان', key: 'provinceReview', kind: 'int' },
      { header: 'بررسی ستاد', key: 'hqReview', kind: 'int' },
      { header: 'سایر مراحل', key: 'workflowOther', kind: 'int' },
      { header: 'در گردش‌کار', key: 'inWorkflow', kind: 'int' },
    ],
    rows: [...rows]
      .sort((a, b) => b.permitRequests - a.permitRequests)
      .map((row) => ({
        province: displayTerritory(row.provinceName, row.provincePath ?? undefined),
        region: displayTerritory(row.regionName, row.regionPath ?? undefined),
        name: displayTerritory(row.schoolName, row.schoolKey),
        code: formatOrganUnitCode(row.schoolLocalId) ?? '',
        permitRequests: row.permitRequests,
        issued: row.issued,
        rejected: row.rejected,
        managerPending: row.managerPending,
        regionReview: row.regionReview,
        provinceReview: row.provinceReview,
        hqReview: row.hqReview,
        workflowOther: row.workflowOther,
        inWorkflow: row.inWorkflow,
      })),
  };
}

export async function downloadPermitAnalyticsWorkbook(input: {
  viewData: HqInternshipAnalyticsReportData;
  regionRows: HqInternshipAnalyticsByRegionRow[];
  schoolRows: HqInternshipAnalyticsBySchoolRow[];
  provinceFilterLabel: string;
}): Promise<void> {
  const { viewData } = input;
  const s = viewData.summary;
  const w = viewData.window;
  const issuedPct = s.cohortPermitRequests > 0 ? (100 * s.issued) / s.cohortPermitRequests : 0;
  const headline: Metric[] = [
    { label: 'درخواست مجوز', value: s.cohortPermitRequests, kind: 'int' },
    { label: 'مجوز صادرشده', value: s.issued, kind: 'int' },
    { label: 'درصد صدور', value: issuedPct, kind: 'percent' },
    { label: 'رد شده', value: s.rejected, kind: 'int' },
    { label: 'در گردش‌کار', value: s.inWorkflow, kind: 'int' },
    { label: 'جمع ساعات دوره', value: s.totalCourseHours, kind: 'decimal' },
    { label: 'میانگین ساعت دوره', value: s.avgCourseHours, kind: 'decimal' },
  ];
  const grade = countSheet('پایه', 'توزیع پایه تحصیلی — محدودهٔ دریافت از سامانه', [
    { title: 'دهم و سایر', count: (s.grade10 ?? 0) + (s.gradeOther ?? 0) },
    { title: 'یازدهم', count: s.grade11 },
    { title: 'دوازدهم', count: s.grade12 },
  ]);
  const branch = countSheet('شاخه', 'توزیع شاخه تحصیلی', [
    { title: 'صنعت', count: s.branchIndustry },
    { title: 'هنر', count: s.branchArt },
    { title: 'خدمات', count: s.branchServices },
    { title: 'کشاورزی', count: s.branchAgriculture },
    { title: 'نامشخص', count: s.branchUnknown },
  ]);
  const period = countSheet('نوع دوره', 'نوع دوره', [
    { title: 'ضمن سال', count: s.periodDuringYear },
    { title: 'تابستان', count: s.periodSummer },
    { title: 'نامشخص', count: s.periodUnknown },
  ]);
  const location = countSheet('محل اجرا', 'محل اجرا', [
    { title: 'داخل هنرستان', count: s.locationInside },
    { title: 'خارج هنرستان', count: s.locationOutside },
    { title: 'نامشخص', count: s.locationUnknown },
  ]);
  const gender = countSheet('جنسیت', 'جنسیت هنرجو', [
    { title: 'دختر', count: s.genderFemale },
    { title: 'پسر', count: s.genderMale },
    { title: 'مختلط', count: s.genderBoth },
    { title: 'نامشخص', count: s.genderUnknown },
  ]);
  const majors = countSheet(
    'رشته',
    'توزیع رشته',
    viewData.byMajor.map((row) => ({ title: row.majorTitle || row.majorId, count: row.permitRequests })),
  );
  const years = countSheet(
    'سال تحصیلی',
    'توزیع سال تحصیلی',
    viewData.byAcademicYear.map((row) => ({ title: yearLabel(row.academicYear), count: row.permitRequests })),
  );
  const branchesDetail: ProSheet = {
    name: 'شاخه تفصیلی',
    title: 'صدور مجوز به تفکیک شاخه',
    columns: [
      { header: 'شاخه', key: 'title', kind: 'text', width: 24 },
      { header: 'درخواست', key: 'permitRequests', kind: 'int' },
      { header: 'صادرشده', key: 'issued', kind: 'int' },
      { header: 'رد شده', key: 'rejected', kind: 'int' },
      { header: 'در گردش‌کار', key: 'inWorkflow', kind: 'int' },
      { header: 'درصد صدور', key: 'pct', kind: 'formula', formula: percentFormula(2, 3) },
    ],
    rows: viewData.byBranch.map((row) => ({
      title: row.branchTitle || row.branchKey,
      permitRequests: row.permitRequests,
      issued: row.issued,
      rejected: row.rejected,
      inWorkflow: row.inWorkflow,
    })),
  };
  addAnalysis(branchesDetail, [
    { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد در گردش‌کار', part: 'inWorkflow', total: 'permitRequests' },
    { kind: 'share', header: 'سهم از کل درخواست', part: 'permitRequests' },
    { kind: 'rank', header: 'رتبهٔ صدور', part: 'issued' },
  ]);
  const permitSpecs: Analysis[] = [
    { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد در گردش‌کار', part: 'inWorkflow', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد اصلاح مدیر', part: 'managerPending', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد بررسی منطقه', part: 'regionReview', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد بررسی استان', part: 'provinceReview', total: 'permitRequests' },
    { kind: 'rate', header: 'درصد بررسی ستاد', part: 'hqReview', total: 'permitRequests' },
    { kind: 'share', header: 'سهم از کل درخواست', part: 'permitRequests' },
    { kind: 'share', header: 'سهم از کل صادره', part: 'issued' },
    { kind: 'share', header: 'سهم از کل ردشده', part: 'rejected' },
    { kind: 'rank', header: 'رتبهٔ درخواست', part: 'permitRequests' },
    { kind: 'rank', header: 'رتبهٔ صدور', part: 'issued' },
  ];
  const hierarchy = enrichPermitHierarchy(viewData.byProvince, input.regionRows, input.schoolRows);
  const province = addAnalysis(permitProvinceSheet(viewData.byProvince), [
    ...permitSpecs,
    { kind: 'rate', header: 'درصد صدور یازدهم', part: 'grade11Issued', total: 'grade11' },
    { kind: 'rate', header: 'درصد رد یازدهم', part: 'grade11Rejected', total: 'grade11' },
    { kind: 'rate', header: 'درصد صدور دوازدهم', part: 'grade12Issued', total: 'grade12' },
    { kind: 'rate', header: 'درصد رد دوازدهم', part: 'grade12Rejected', total: 'grade12' },
  ]);
  const region = addAnalysis(permitRegionSheet(hierarchy.regions), permitSpecs);
  const school = addAnalysis(permitSchoolSheet(hierarchy.schools), permitSpecs);
  addRemain(province, [{ header: 'بدون صدور', total: 'permitRequests', part: 'issued' }]);
  addRemain(region, [{ header: 'بدون صدور', total: 'permitRequests', part: 'issued' }]);
  addRemain(school, [{ header: 'بدون صدور', total: 'permitRequests', part: 'issued' }]);
  const provinceGrade = provinceGradeSheet(
    viewData.byProvince.map((row) => ({
      province: displayTerritory(row.provinceName, row.provincePath),
      byGrade: Object.fromEntries(
        Object.entries(row.byGrade ?? {}).map(([k, v]) => [k, { total: v.submitted, done: v.issued, rejected: v.rejected }]),
      ),
    })),
    { total: 'درخواست', done: 'صادرشده' },
  );
  const majorsDetail = flowDetailSheet(
    'رشته تفصیلی',
    'صدور مجوز به تفکیک رشته',
    'رشته',
    { requests: 'درخواست', done: 'صادرشده', rejected: 'رد شده', pending: 'در گردش‌کار' },
    viewData.byMajor.map((row) => ({
      title: row.majorTitle || row.majorId,
      requests: row.permitRequests,
      done: row.issued,
      rejected: row.rejected,
      pending: row.inWorkflow,
    })),
  );
  const yearsDetail = flowDetailSheet(
    'سال تفصیلی',
    'صدور مجوز به تفکیک سال تحصیلی',
    'سال تحصیلی',
    { requests: 'درخواست', done: 'صادرشده', rejected: 'رد شده', other: 'مانده' },
    viewData.byAcademicYear.map((row) => ({
      title: yearLabel(row.academicYear),
      requests: row.permitRequests,
      done: row.issued,
      rejected: row.rejected,
      other: Math.max(0, row.permitRequests - row.issued - row.rejected),
    })),
  );
  const trend = timeSheet(
    viewData.timeBuckets.map((row) => ({ start: row.start, count: row.permitRequests })),
    w.bucket,
    'درخواست مجوز',
  );
  const req = s.cohortPermitRequests || 0;
  const pctOf = (value: number) => (req ? (100 * (value ?? 0)) / req : 0);
  const allMetrics = metricsSheet('شاخص‌ها', 'همه شاخص‌های عددی مجوز (محدودهٔ دریافت از سامانه)', [
    { label: 'کل ردیف در پنجره', value: viewData.totalsAllInWindow, kind: 'int' },
    ...headline,
    { label: 'درصد رد', value: pctOf(s.rejected), kind: 'percent' },
    { label: 'درصد در گردش‌کار', value: pctOf(s.inWorkflow), kind: 'percent' },
    { label: 'اصلاح مدیر', value: s.managerPending, kind: 'int' },
    { label: 'درصد اصلاح مدیر', value: pctOf(s.managerPending), kind: 'percent' },
    { label: 'بررسی منطقه', value: s.regionReview, kind: 'int' },
    { label: 'درصد بررسی منطقه', value: pctOf(s.regionReview), kind: 'percent' },
    { label: 'بررسی استان', value: s.provinceReview, kind: 'int' },
    { label: 'درصد بررسی استان', value: pctOf(s.provinceReview), kind: 'percent' },
    { label: 'بررسی ستاد', value: s.hqReview, kind: 'int' },
    { label: 'درصد بررسی ستاد', value: pctOf(s.hqReview), kind: 'percent' },
    { label: 'سایر مراحل', value: s.workflowOther, kind: 'int' },
    { label: 'دوره دارای ساعت', value: s.withCourseHours, kind: 'int' },
    { label: 'درصد دوره دارای ساعت', value: pctOf(s.withCourseHours), kind: 'percent' },
    { label: 'پایه دهم', value: s.grade10, kind: 'int' },
    { label: 'پایه یازدهم', value: s.grade11, kind: 'int' },
    { label: 'پایه دوازدهم', value: s.grade12, kind: 'int' },
    { label: 'سایر پایه‌ها', value: s.gradeOther, kind: 'int' },
    { label: 'سهم پایه یازدهم', value: pctOf(s.grade11), kind: 'percent' },
    { label: 'سهم پایه دوازدهم', value: pctOf(s.grade12), kind: 'percent' },
    { label: 'شاخه صنعت', value: s.branchIndustry, kind: 'int' },
    { label: 'شاخه هنر', value: s.branchArt, kind: 'int' },
    { label: 'شاخه خدمات', value: s.branchServices, kind: 'int' },
    { label: 'شاخه کشاورزی', value: s.branchAgriculture, kind: 'int' },
    { label: 'دوره تابستان', value: s.periodSummer, kind: 'int' },
    { label: 'دوره ضمن سال', value: s.periodDuringYear, kind: 'int' },
    { label: 'داخل هنرستان', value: s.locationInside, kind: 'int' },
    { label: 'خارج هنرستان', value: s.locationOutside, kind: 'int' },
    { label: 'سهم خارج هنرستان', value: pctOf(s.locationOutside), kind: 'percent' },
    { label: 'پسر', value: s.genderMale, kind: 'int' },
    { label: 'دختر', value: s.genderFemale, kind: 'int' },
    { label: 'مختلط', value: s.genderBoth, kind: 'int' },
    { label: 'سهم دختر', value: pctOf(s.genderFemale), kind: 'percent' },
    { label: 'تعداد استان دارای درخواست', value: viewData.byProvince.filter((row) => row.permitRequests > 0).length, kind: 'int' },
    { label: 'تعداد منطقه دارای درخواست', value: hierarchy.regions.filter((row) => row.permitRequests > 0).length, kind: 'int' },
    { label: 'تعداد مدرسه دارای درخواست', value: hierarchy.schools.filter((row) => row.permitRequests > 0).length, kind: 'int' },
    { label: 'تعداد مدرسه بدون هیچ مجوز صادره', value: hierarchy.schools.filter((row) => row.permitRequests > 0 && row.issued === 0).length, kind: 'int' },
    { label: 'تعداد رشته', value: viewData.byMajor.length, kind: 'int' },
  ]);
  const fact = school.rows.length ? school : region.rows.length ? region : province;
  const live = installTerritoryFilters({
    fact,
    fields: territoryFields(fact, { province: input.provinceFilterLabel }),
    scopeNotes: [
      { label: 'زمان تولید', value: viewData.generatedAt },
      { label: 'از تاریخ', value: w.from ?? 'بدون محدودیت' },
      { label: 'تا تاریخ', value: w.to ?? 'بدون محدودیت' },
      { label: 'تجمیع زمانی', value: bucketFa(w.bucket) },
      { label: 'سال تحصیلی', value: yearLabel(w.academicYear) },
      { label: 'نوع دوره', value: labelOf(PERIOD_LABELS, w.periodType) },
      { label: 'محل اجرا', value: labelOf(LOCATION_LABELS, w.locationScope) },
      { label: 'جنسیت', value: labelOf(STUDENT_GENDER_LABELS, w.studentGender) },
      { label: 'رشته', value: w.majorId || 'همه' },
    ],
  });
  const requests = live.cached('permitRequests');
  const issued = live.cached('issued');
  const dashboard = mixedMetricsSheet('داشبورد', `گزارش مجوز — ${NOTE}`, [
    { label: 'درخواست مجوز', value: requests, kind: 'int', formula: live.sumFormula('permitRequests') },
    { label: 'مجوز صادرشده', value: issued, kind: 'int', formula: live.sumFormula('issued') },
    { label: 'درصد صدور', value: requests ? (100 * issued) / requests : 0, kind: 'percent', formula: 'IF(B3=0,0,B4/B3)' },
    { label: 'رد شده', value: live.cached('rejected'), kind: 'int', formula: live.sumFormula('rejected') },
    { label: 'در گردش‌کار', value: live.cached('inWorkflow'), kind: 'int', formula: live.sumFormula('inWorkflow') },
    { label: 'جمع ساعات دوره (محدودهٔ دریافت)', value: s.totalCourseHours, kind: 'decimal' },
    { label: 'میانگین ساعت دوره (محدودهٔ دریافت)', value: s.avgCourseHours, kind: 'decimal' },
    { label: 'اصلاح مدیر', value: live.cached('managerPending'), kind: 'int', formula: live.sumFormula('managerPending') },
    { label: 'بررسی منطقه', value: live.cached('regionReview'), kind: 'int', formula: live.sumFormula('regionReview') },
    { label: 'بررسی استان', value: live.cached('provinceReview'), kind: 'int', formula: live.sumFormula('provinceReview') },
    { label: 'بررسی ستاد', value: live.cached('hqReview'), kind: 'int', formula: live.sumFormula('hqReview') },
    { label: 'درصد رد', value: requests ? (100 * live.cached('rejected')) / requests : 0, kind: 'percent', formula: 'IF(B3=0,0,B6/B3)' },
    { label: 'درصد در گردش‌کار', value: requests ? (100 * live.cached('inWorkflow')) / requests : 0, kind: 'percent', formula: 'IF(B3=0,0,B7/B3)' },
    { label: 'تعداد واحد دارای درخواست (ردیف‌های فیلترشده)', value: fact.rows.filter((row) => Number(row.permitRequests) > 0).length, kind: 'int', formula: live.countFormula('permitRequests', '">0"') },
    { label: 'میانگین درخواست هر واحد', value: 0, kind: 'decimal', formula: 'IF(B16=0,0,B3/B16)' },
    { label: 'میانگین صدور هر واحد', value: 0, kind: 'decimal', formula: 'IF(B16=0,0,B4/B16)' },
  ]);
  const status = liveCountSheet(
    'وضعیت',
    'وضعیت گردش‌کار — با برگهٔ فیلتر عوض می‌شود',
    [
      { title: 'مجوز صادرشده', key: 'issued' },
      { title: 'رد شده', key: 'rejected' },
      { title: 'اصلاح مدیر', key: 'managerPending' },
      { title: 'بررسی منطقه', key: 'regionReview' },
      { title: 'بررسی استان', key: 'provinceReview' },
      { title: 'بررسی ستاد', key: 'hqReview' },
      { title: 'سایر مراحل', key: 'workflowOther' },
    ],
    live.sumFormula,
    live.cached,
  );
  const attention = attentionSheet(
    school.rows.length ? school.rows : region.rows,
    school.rows.length
      ? [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'region' },
          { header: 'مدرسه', key: 'name' },
        ]
      : [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'name' },
        ],
    [
      { header: 'درخواست', key: 'permitRequests' },
      { header: 'صادرشده', key: 'issued' },
      { header: 'رد شده', key: 'rejected' },
      { header: 'در گردش', key: 'inWorkflow' },
    ],
    [
      { reason: 'درخواست دارد ولی هیچ مجوزی صادر نشده', test: (row) => metricNumber(row, 'permitRequests') > 0 && metricNumber(row, 'issued') === 0 },
      { reason: 'رد بیشتر از صدور', test: (row) => metricNumber(row, 'rejected') > metricNumber(row, 'issued') },
      { reason: 'درصد صدور زیر ۲۰ درصد با حداقل ۱۰ درخواست', test: (row) => metricNumber(row, 'permitRequests') >= 10 && metricNumber(row, 'issued') / metricNumber(row, 'permitRequests') < 0.2 },
    ],
  );
  const sheets: ProSheet[] = [
    dashboard,
    ...live.sheets,
    attention,
    allMetrics,
    status,
    grade,
    branch,
    branchesDetail,
    period,
    location,
    gender,
    majors,
    majorsDetail,
    years,
    yearsDetail,
    province,
    provinceGrade,
    region,
    school,
    trend,
    notesSheet(viewData.meta?.notesFa ?? []) ?? { name: 'یادداشت', title: 'یادداشت', columns: [{ header: 'یادداشت', key: 'note', kind: 'text' }], rows: [] },
  ].filter(keepSheet);
  const chartSpecs: DashChart[] = [
    namedCountChart('وضعیت', 'وضعیت گردش‌کار'),
    { title: 'روند درخواست مجوز', kind: 'line', dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'count', title: 'درخواست' }] },
    namedCountChart('پایه', 'پایه تحصیلی', 'pie'),
    namedCountChart('شاخه', 'شاخه تحصیلی', 'pie'),
    namedCountChart('جنسیت', 'جنسیت', 'pie'),
    namedCountChart('نوع دوره', 'نوع دوره', 'pie'),
    namedCountChart('محل اجرا', 'محل اجرا', 'pie'),
    namedCountChart('رشته', 'رشته‌ها', 'bar'),
    { title: 'صدور و رد به تفکیک رشته', kind: 'bar', dataSheet: 'رشته تفصیلی', categoryKey: 'title', series: [{ key: 'done', title: 'صادرشده' }, { key: 'rejected', title: 'رد شده' }, { key: 'pending', title: 'در گردش' }], maxRows: 20 },
    { title: 'صدور به تفکیک سال تحصیلی', kind: 'col', dataSheet: 'سال تفصیلی', categoryKey: 'title', series: [{ key: 'done', title: 'صادرشده' }, { key: 'rejected', title: 'رد شده' }] },
    { title: 'صدور به تفکیک شاخه', kind: 'col', dataSheet: 'شاخه تفصیلی', categoryKey: 'title', series: [{ key: 'issued', title: 'صادرشده' }, { key: 'rejected', title: 'رد شده' }, { key: 'inWorkflow', title: 'در گردش' }] },
    { title: 'روند تجمعی درخواست مجوز', kind: 'line', dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'cum', title: 'تجمعی' }] },
    { title: 'صدور مجوز در استان‌ها', kind: 'col', dataSheet: 'استان', categoryKey: 'name', series: [{ key: 'permitRequests', title: 'درخواست' }, { key: 'issued', title: 'صادرشده' }], maxRows: 31 },
    { title: '۲۰ مدرسهٔ اول از نظر درخواست', kind: 'bar', dataSheet: 'مدرسه', categoryKey: 'name', series: [{ key: 'permitRequests', title: 'درخواست' }, { key: 'issued', title: 'صادرشده' }], maxRows: 20 },
  ];
  const charts = placeDashboardCharts(chartSpecs.filter((chart) => sheets.some((sheet) => sheet.name === chart.dataSheet && sheet.rows.length > 0)));
  await downloadProfessionalWorkbook(`hq-internship-analytics-${ymd()}.xlsx`, { title: 'گزارش مجوز کارورزی', sheets, charts });
}

function locationFlowColumns(startCol: number): ProColumn[] {
  return [
    { header: 'درخواست ثبت محل', key: 'registrations', kind: 'int' },
    { header: 'تأیید شده', key: 'approved', kind: 'int' },
    { header: 'درصد تأیید', key: 'approvedPct', kind: 'formula', formula: percentFormula(startCol, startCol + 1) },
    { header: 'بازگشت جهت اصلاح', key: 'returned', kind: 'int' },
    { header: 'در انتظار بررسی', key: 'submittedPending', kind: 'int' },
    { header: 'در جریان بررسی', key: 'inReview', kind: 'int' },
    { header: 'تعیین توسط مدیر', key: 'managerAssigned', kind: 'int' },
    { header: 'ثبت توسط هنرجو', key: 'studentSelf', kind: 'int' },
    { header: 'رد شده', key: 'rejected', kind: 'int' },
  ];
}

export async function downloadLocationAnalyticsWorkbook(input: {
  viewData: HqLocationAnalyticsReportData;
  regionRows: HqLocationAnalyticsByRegionRow[];
  schoolRows: HqLocationAnalyticsBySchoolRow[];
  provinceFilterLabel: string;
}): Promise<void> {
  const { viewData } = input;
  const hierarchy = enrichLocationHierarchy(viewData.byProvince, input.regionRows, input.schoolRows);
  const s = viewData.summary;
  const w = viewData.window;
  const grade = countSheet('پایه', 'پایه تحصیلی — محدودهٔ دریافت از سامانه', [
    { title: 'دهم', count: s.grade10 },
    { title: 'یازدهم', count: s.grade11 },
    { title: 'دوازدهم', count: s.grade12 },
    { title: 'سایر', count: s.gradeOther },
  ]);
  const location = countSheet('محل اجرا', 'محل اجرا', [
    { title: 'داخل', count: s.locationInside },
    { title: 'خارج', count: s.locationOutside },
    { title: 'نامشخص', count: s.locationUnknown },
  ]);
  const org = countSheet('نوع مرکز', 'نوع مرکز', [
    { title: 'خصوصی', count: s.orgPrivate },
    { title: 'دولتی', count: s.orgGovernmental },
    { title: 'نامشخص', count: s.orgUnknown },
  ]);
  const period = countSheet('نوع دوره', 'نوع دوره', [
    { title: 'ضمن سال', count: s.periodDuringYear },
    { title: 'تابستان', count: s.periodSummer },
    { title: 'نامشخص', count: s.periodUnknown },
  ]);
  const gender = countSheet('جنسیت', 'جنسیت هنرجو', [
    { title: 'دختر', count: s.genderFemale },
    { title: 'پسر', count: s.genderMale },
    { title: 'مختلط', count: s.genderBoth },
    { title: 'نامشخص', count: s.genderUnknown },
  ]);
  const approval = countSheet('مسیر تأیید', 'مسیر تأیید مدیر', [
    { title: 'داخل هنرستان', count: s.approvalInside },
    { title: 'خارج هنرستان', count: s.approvalOutside },
    { title: 'نامشخص', count: s.approvalUnknown },
  ]);
  const majors = countSheet('رشته', 'رشته', viewData.byMajor.map((row) => ({ title: row.majorTitle || row.majorId, count: row.registrations })));
  const years = countSheet('سال تحصیلی', 'سال تحصیلی', viewData.byAcademicYear.map((row) => ({ title: yearLabel(row.academicYear), count: row.registrations })));
  const activity = countSheet('زمینه کاری', 'زمینه کاری مرکز', viewData.byActivityField.map((row) => ({ title: row.activityField || 'نامشخص', count: row.registrations })));
  const orgDetail: ProSheet = {
    name: 'مرکز تفصیلی',
    title: 'ثبت محل به تفکیک نوع مرکز',
    columns: [
      { header: 'نوع مرکز', key: 'title', kind: 'text', width: 24 },
      { header: 'درخواست', key: 'registrations', kind: 'int' },
      { header: 'تأیید', key: 'approved', kind: 'int' },
      { header: 'رد', key: 'rejected', kind: 'int' },
      { header: 'در انتظار', key: 'submittedPending', kind: 'int' },
      { header: 'درصد تأیید', key: 'pct', kind: 'formula', formula: percentFormula(2, 3) },
    ],
    rows: viewData.byOrgType.map((row) => ({
      title: row.orgTypeTitle || row.orgType,
      registrations: row.registrations,
      approved: row.approved,
      rejected: row.rejected,
      submittedPending: row.submittedPending,
    })),
  };
  const province: ProSheet = {
    name: 'استان',
    title: 'ثبت محل به تفکیک استان',
    columns: [
      ...territoryBaseColumns('استان', 'کد واحد'),
      ...locationFlowColumns(3),
      { header: 'پایه یازدهم', key: 'grade11', kind: 'int' },
      { header: 'تأیید یازدهم', key: 'grade11Approved', kind: 'int' },
      { header: 'پایه دوازدهم', key: 'grade12', kind: 'int' },
      { header: 'تأیید دوازدهم', key: 'grade12Approved', kind: 'int' },
    ],
    rows: [...viewData.byProvince]
      .sort((a, b) => b.registrations - a.registrations)
      .map((row) => ({
        name: displayTerritory(row.provinceName, row.provincePath),
        code: formatOrganUnitCode(row.provinceLocalId) ?? '',
        registrations: row.registrations,
        approved: row.approved,
        returned: row.returned,
        submittedPending: row.submittedPending,
        inReview: row.inReview,
        managerAssigned: row.managerAssigned,
        studentSelf: row.studentSelf,
        rejected: row.rejected,
        grade11: row.grade11,
        grade11Approved: row.grade11Approved,
        grade12: row.grade12,
        grade12Approved: row.grade12Approved,
      })),
  };
  const region: ProSheet = {
    name: 'منطقه',
    title: 'ثبت محل به تفکیک منطقه',
    columns: [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      { header: 'منطقه', key: 'name', kind: 'text', width: 24 },
      { header: 'کد منطقه', key: 'code', kind: 'text' },
      ...locationFlowColumns(4),
    ],
    rows: [...hierarchy.regions]
      .sort((a, b) => b.registrations - a.registrations)
      .map((row) => ({
        province: displayTerritory(row.provinceName, row.provincePath ?? undefined),
        name: displayTerritory(row.regionName, row.regionPath),
        code: formatOrganUnitCode(row.regionLocalId) ?? '',
        registrations: row.registrations,
        approved: row.approved,
        returned: row.returned,
        submittedPending: row.submittedPending,
        inReview: row.inReview,
        managerAssigned: row.managerAssigned,
        studentSelf: row.studentSelf,
        rejected: row.rejected,
      })),
  };
  const school: ProSheet = {
    name: 'مدرسه',
    title: 'ثبت محل به تفکیک مدرسه',
    columns: [
      { header: 'استان', key: 'province', kind: 'text' },
      { header: 'منطقه', key: 'region', kind: 'text' },
      { header: 'مدرسه', key: 'name', kind: 'text', width: 28 },
      { header: 'کد مدرسه', key: 'code', kind: 'text' },
      ...locationFlowColumns(5),
    ],
    rows: [...hierarchy.schools]
      .sort((a, b) => b.registrations - a.registrations)
      .map((row) => ({
        province: displayTerritory(row.provinceName, row.provincePath ?? undefined),
        region: displayTerritory(row.regionName, row.regionPath ?? undefined),
        name: displayTerritory(row.schoolName, row.schoolKey),
        code: formatOrganUnitCode(row.schoolLocalId) ?? '',
        registrations: row.registrations,
        approved: row.approved,
        returned: row.returned,
        submittedPending: row.submittedPending,
        inReview: row.inReview,
        managerAssigned: row.managerAssigned,
        studentSelf: row.studentSelf,
        rejected: row.rejected,
      })),
  };
  const trend = timeSheet(
    viewData.timeBuckets.map((row) => ({ start: row.start, count: row.registrations })),
    w.bucket,
    'ثبت محل',
  );
  const locSpecs: Analysis[] = [
    { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'registrations' },
    { kind: 'rate', header: 'درصد بازگشت', part: 'returned', total: 'registrations' },
    { kind: 'rate', header: 'درصد در انتظار', part: 'submittedPending', total: 'registrations' },
    { kind: 'rate', header: 'درصد در جریان', part: 'inReview', total: 'registrations' },
    { kind: 'rate', header: 'سهم تعیین مدیر', part: 'managerAssigned', total: 'registrations' },
    { kind: 'rate', header: 'سهم ثبت هنرجو', part: 'studentSelf', total: 'registrations' },
    { kind: 'share', header: 'سهم از کل درخواست', part: 'registrations' },
    { kind: 'share', header: 'سهم از کل تأیید', part: 'approved' },
    { kind: 'rank', header: 'رتبهٔ درخواست', part: 'registrations' },
    { kind: 'rank', header: 'رتبهٔ تأیید', part: 'approved' },
  ];
  addAnalysis(province, [
    ...locSpecs,
    { kind: 'rate', header: 'درصد تأیید یازدهم', part: 'grade11Approved', total: 'grade11' },
    { kind: 'rate', header: 'درصد تأیید دوازدهم', part: 'grade12Approved', total: 'grade12' },
  ]);
  addAnalysis(region, locSpecs);
  addAnalysis(school, locSpecs);
  addRemain(province, [{ header: 'بدون تأیید', total: 'registrations', part: 'approved' }]);
  addRemain(region, [{ header: 'بدون تأیید', total: 'registrations', part: 'approved' }]);
  addRemain(school, [{ header: 'بدون تأیید', total: 'registrations', part: 'approved' }]);
  addAnalysis(orgDetail, [
    { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'registrations' },
    { kind: 'rate', header: 'درصد در انتظار', part: 'submittedPending', total: 'registrations' },
    { kind: 'share', header: 'سهم از کل', part: 'registrations' },
  ]);
  const flowLabels = { requests: 'درخواست', done: 'تأیید', rejected: 'رد', pending: 'در انتظار' };
  const majorsDetail = flowDetailSheet(
    'رشته تفصیلی',
    'ثبت محل به تفکیک رشته',
    'رشته',
    flowLabels,
    viewData.byMajor.map((row) => ({
      title: row.majorTitle || row.majorId,
      requests: row.registrations,
      done: row.approved,
      rejected: row.rejected,
      pending: row.submittedPending,
    })),
  );
  const activityDetail = flowDetailSheet(
    'زمینه تفصیلی',
    'ثبت محل به تفکیک زمینه کاری مرکز',
    'زمینه کاری',
    flowLabels,
    viewData.byActivityField.map((row) => ({
      title: row.activityField || 'نامشخص',
      requests: row.registrations,
      done: row.approved,
      rejected: row.rejected,
      pending: row.submittedPending,
    })),
  );
  const yearsDetail = flowDetailSheet(
    'سال تفصیلی',
    'ثبت محل به تفکیک سال تحصیلی',
    'سال تحصیلی',
    { requests: 'درخواست', done: 'تأیید', rejected: 'رد', other: 'مانده' },
    viewData.byAcademicYear.map((row) => ({
      title: yearLabel(row.academicYear),
      requests: row.registrations,
      done: row.approved,
      rejected: row.rejected,
      other: Math.max(0, row.registrations - row.approved - row.rejected),
    })),
  );
  const provinceGrade = provinceGradeSheet(
    viewData.byProvince.map((row) => ({
      province: displayTerritory(row.provinceName, row.provincePath),
      byGrade: Object.fromEntries(
        Object.entries(row.byGrade ?? {}).map(([k, v]) => [k, { total: v.registrations, done: v.approved, rejected: v.rejected }]),
      ),
    })),
    { total: 'درخواست', done: 'تأیید' },
  );
  const reg = s.cohortRegistrations || 0;
  const pctOfReg = (value: number) => (reg ? (100 * (value ?? 0)) / reg : 0);
  const allMetrics = metricsSheet('شاخص‌ها', 'همه شاخص‌های عددی ثبت محل (محدودهٔ دریافت از سامانه)', [
    { label: 'کل ردیف در پنجره', value: viewData.totalsAllInWindow, kind: 'int' },
    { label: 'کل ثبت‌ها', value: s.registrationsTotal, kind: 'int' },
    { label: 'درخواست ثبت محل', value: reg, kind: 'int' },
    { label: 'تأیید شده', value: s.approved, kind: 'int' },
    { label: 'درصد تأیید', value: pctOfReg(s.approved), kind: 'percent' },
    { label: 'رد شده', value: s.rejected, kind: 'int' },
    { label: 'درصد رد', value: pctOfReg(s.rejected), kind: 'percent' },
    { label: 'بازگشت جهت اصلاح', value: s.returned, kind: 'int' },
    { label: 'درصد بازگشت', value: pctOfReg(s.returned), kind: 'percent' },
    { label: 'در انتظار بررسی', value: s.submittedPending, kind: 'int' },
    { label: 'درصد در انتظار', value: pctOfReg(s.submittedPending), kind: 'percent' },
    { label: 'تعیین توسط مدیر', value: s.managerAssigned, kind: 'int' },
    { label: 'ثبت توسط هنرجو', value: s.studentSelf, kind: 'int' },
    { label: 'سهم ثبت هنرجو', value: pctOfReg(s.studentSelf), kind: 'percent' },
    { label: 'پایه دهم', value: s.grade10, kind: 'int' },
    { label: 'پایه یازدهم', value: s.grade11, kind: 'int' },
    { label: 'پایه دوازدهم', value: s.grade12, kind: 'int' },
    { label: 'داخل هنرستان', value: s.locationInside, kind: 'int' },
    { label: 'خارج هنرستان', value: s.locationOutside, kind: 'int' },
    { label: 'سهم خارج هنرستان', value: pctOfReg(s.locationOutside), kind: 'percent' },
    { label: 'مرکز خصوصی', value: s.orgPrivate, kind: 'int' },
    { label: 'مرکز دولتی', value: s.orgGovernmental, kind: 'int' },
    { label: 'سهم مرکز خصوصی', value: pctOfReg(s.orgPrivate), kind: 'percent' },
    { label: 'دوره تابستان', value: s.periodSummer, kind: 'int' },
    { label: 'دوره ضمن سال', value: s.periodDuringYear, kind: 'int' },
    { label: 'پسر', value: s.genderMale, kind: 'int' },
    { label: 'دختر', value: s.genderFemale, kind: 'int' },
    { label: 'مسیر تأیید داخل', value: s.approvalInside, kind: 'int' },
    { label: 'مسیر تأیید خارج', value: s.approvalOutside, kind: 'int' },
    { label: 'تعداد استان دارای ثبت', value: viewData.byProvince.filter((row) => row.registrations > 0).length, kind: 'int' },
    { label: 'تعداد منطقه دارای ثبت', value: hierarchy.regions.filter((row) => row.registrations > 0).length, kind: 'int' },
    { label: 'تعداد مدرسه دارای ثبت', value: hierarchy.schools.filter((row) => row.registrations > 0).length, kind: 'int' },
    { label: 'مدرسه بدون هیچ تأیید', value: hierarchy.schools.filter((row) => row.registrations > 0 && row.approved === 0).length, kind: 'int' },
    { label: 'تعداد رشته', value: viewData.byMajor.length, kind: 'int' },
    { label: 'تعداد زمینه کاری', value: viewData.byActivityField.length, kind: 'int' },
  ]);
  const fact = school.rows.length ? school : region.rows.length ? region : province;
  const live = installTerritoryFilters({
    fact,
    fields: territoryFields(fact, { province: input.provinceFilterLabel }),
    scopeNotes: [
      { label: 'زمان تولید', value: viewData.generatedAt },
      { label: 'از تاریخ', value: w.from ?? 'بدون محدودیت' },
      { label: 'تا تاریخ', value: w.to ?? 'بدون محدودیت' },
      { label: 'تجمیع زمانی', value: bucketFa(w.bucket) },
      { label: 'سال تحصیلی', value: yearLabel(w.academicYear) },
      { label: 'نوع دوره', value: labelOf(PERIOD_LABELS, w.periodType) },
      { label: 'محل اجرا', value: labelOf(LOCATION_LABELS, w.locationScope) },
      { label: 'جنسیت', value: labelOf(STUDENT_GENDER_LABELS, w.studentGender) },
      { label: 'نوع مرکز', value: w.orgType || 'همه' },
      { label: 'پایه', value: w.grade || 'همه' },
      { label: 'رشته', value: w.majorId || 'همه' },
      { label: 'زمینه کاری', value: w.activityField || 'همه' },
      { label: 'مسیر تأیید', value: w.approvalPath || 'همه' },
      { label: 'کانال ثبت', value: w.assignedByManager === true ? 'مدیر' : w.assignedByManager === false ? 'هنرجو' : 'همه' },
    ],
  });
  const registrations = live.cached('registrations');
  const approved = live.cached('approved');
  const dashboard = mixedMetricsSheet('داشبورد', `گزارش ثبت محل کارورزی — ${NOTE}`, [
    { label: 'درخواست ثبت محل', value: registrations, kind: 'int', formula: live.sumFormula('registrations') },
    { label: 'تأیید شده', value: approved, kind: 'int', formula: live.sumFormula('approved') },
    { label: 'درصد تأیید', value: registrations ? (100 * approved) / registrations : 0, kind: 'percent', formula: 'IF(B3=0,0,B4/B3)' },
    { label: 'بازگشت جهت اصلاح', value: live.cached('returned'), kind: 'int', formula: live.sumFormula('returned') },
    { label: 'در انتظار بررسی', value: live.cached('submittedPending'), kind: 'int', formula: live.sumFormula('submittedPending') },
    { label: 'تعیین توسط مدیر', value: live.cached('managerAssigned'), kind: 'int', formula: live.sumFormula('managerAssigned') },
    { label: 'ثبت توسط هنرجو', value: live.cached('studentSelf'), kind: 'int', formula: live.sumFormula('studentSelf') },
    { label: 'رد شده', value: live.cached('rejected'), kind: 'int', formula: live.sumFormula('rejected') },
    { label: 'در جریان بررسی', value: live.cached('inReview'), kind: 'int', formula: live.sumFormula('inReview') },
    { label: 'درصد رد', value: registrations ? (100 * live.cached('rejected')) / registrations : 0, kind: 'percent', formula: 'IF(B3=0,0,B10/B3)' },
    { label: 'درصد بازگشت', value: registrations ? (100 * live.cached('returned')) / registrations : 0, kind: 'percent', formula: 'IF(B3=0,0,B6/B3)' },
    { label: 'درصد در انتظار', value: registrations ? (100 * live.cached('submittedPending')) / registrations : 0, kind: 'percent', formula: 'IF(B3=0,0,B7/B3)' },
    { label: 'سهم ثبت هنرجو', value: registrations ? (100 * live.cached('studentSelf')) / registrations : 0, kind: 'percent', formula: 'IF(B3=0,0,B9/B3)' },
    { label: 'تعداد واحد دارای ثبت (ردیف‌های فیلترشده)', value: fact.rows.filter((row) => Number(row.registrations) > 0).length, kind: 'int', formula: live.countFormula('registrations', '">0"') },
    { label: 'میانگین درخواست هر واحد', value: 0, kind: 'decimal', formula: 'IF(B16=0,0,B3/B16)' },
  ]);
  const status = liveCountSheet(
    'وضعیت',
    'وضعیت ثبت محل — با برگهٔ فیلتر عوض می‌شود',
    [
      { title: 'تأیید شده', key: 'approved' },
      { title: 'رد شده', key: 'rejected' },
      { title: 'بازگشت جهت اصلاح', key: 'returned' },
      { title: 'در انتظار بررسی', key: 'submittedPending' },
    ],
    live.sumFormula,
    live.cached,
  );
  const channel = liveCountSheet(
    'کانال ثبت',
    'کانال ثبت محل — با برگهٔ فیلتر عوض می‌شود',
    [
      { title: 'مدیر', key: 'managerAssigned' },
      { title: 'هنرجو', key: 'studentSelf' },
    ],
    live.sumFormula,
    live.cached,
  );
  const attention = attentionSheet(
    school.rows.length ? school.rows : region.rows,
    school.rows.length
      ? [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'region' },
          { header: 'مدرسه', key: 'name' },
        ]
      : [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'name' },
        ],
    [
      { header: 'درخواست', key: 'registrations' },
      { header: 'تأیید', key: 'approved' },
      { header: 'بازگشت', key: 'returned' },
      { header: 'رد', key: 'rejected' },
    ],
    [
      { reason: 'ثبت دارد ولی هیچ تأییدی ندارد', test: (row) => metricNumber(row, 'registrations') > 0 && metricNumber(row, 'approved') === 0 },
      { reason: 'بازگشت بیشتر از تأیید', test: (row) => metricNumber(row, 'returned') > metricNumber(row, 'approved') },
      { reason: 'درصد تأیید زیر ۲۰ درصد با حداقل ۱۰ درخواست', test: (row) => metricNumber(row, 'registrations') >= 10 && metricNumber(row, 'approved') / metricNumber(row, 'registrations') < 0.2 },
    ],
  );
  const sheets = [
    dashboard,
    ...live.sheets,
    attention,
    allMetrics,
    status,
    channel,
    grade,
    location,
    org,
    orgDetail,
    period,
    gender,
    approval,
    majors,
    majorsDetail,
    years,
    yearsDetail,
    activity,
    activityDetail,
    province,
    provinceGrade,
    region,
    school,
    trend,
    notesSheet(viewData.meta?.notesFa ?? []),
  ].filter(keepSheet);
  const charts = placeDashboardCharts([
    namedCountChart('وضعیت', 'وضعیت ثبت محل'),
    namedCountChart('کانال ثبت', 'کانال ثبت', 'pie'),
    { title: 'روند ثبت محل', kind: 'line' as const, dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'count', title: 'ثبت محل' }] },
    namedCountChart('نوع مرکز', 'نوع مرکز', 'pie'),
    namedCountChart('محل اجرا', 'محل اجرا', 'pie'),
    namedCountChart('جنسیت', 'جنسیت', 'pie'),
    namedCountChart('زمینه کاری', 'زمینه کاری', 'bar'),
    namedCountChart('نوع دوره', 'نوع دوره', 'pie'),
    namedCountChart('مسیر تأیید', 'مسیر تأیید مدیر', 'pie'),
    namedCountChart('پایه', 'پایه تحصیلی', 'pie'),
    { title: 'تأیید و رد به تفکیک رشته', kind: 'bar' as const, dataSheet: 'رشته تفصیلی', categoryKey: 'title', series: [{ key: 'done', title: 'تأیید' }, { key: 'rejected', title: 'رد' }, { key: 'pending', title: 'در انتظار' }], maxRows: 20 },
    { title: 'تأیید و رد به تفکیک زمینه کاری', kind: 'bar' as const, dataSheet: 'زمینه تفصیلی', categoryKey: 'title', series: [{ key: 'done', title: 'تأیید' }, { key: 'rejected', title: 'رد' }], maxRows: 20 },
    { title: 'نوع مرکز تفصیلی', kind: 'col' as const, dataSheet: 'مرکز تفصیلی', categoryKey: 'title', series: [{ key: 'approved', title: 'تأیید' }, { key: 'rejected', title: 'رد' }, { key: 'submittedPending', title: 'در انتظار' }] },
    { title: 'روند تجمعی ثبت محل', kind: 'line' as const, dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'cum', title: 'تجمعی' }] },
    { title: 'ثبت محل در استان‌ها', kind: 'col' as const, dataSheet: 'استان', categoryKey: 'name', series: [{ key: 'registrations', title: 'درخواست' }, { key: 'approved', title: 'تأیید' }, { key: 'returned', title: 'بازگشت' }], maxRows: 31 },
    { title: '۲۰ مدرسهٔ اول از نظر ثبت محل', kind: 'bar' as const, dataSheet: 'مدرسه', categoryKey: 'name', series: [{ key: 'registrations', title: 'درخواست' }, { key: 'approved', title: 'تأیید' }], maxRows: 20 },
  ].filter((chart) => sheets.some((sheet) => sheet.name === chart.dataSheet && sheet.rows.length > 0)));
  await downloadProfessionalWorkbook(`hq-location-analytics-${ymd()}.xlsx`, { title: 'گزارش ثبت محل کارورزی', sheets, charts });
}

function processTerritoryColumns(labels: HqProcessTerritoryMetricLabels, nameCols: ProColumn[]): ProColumn[] {
  const totalCol = nameCols.length + 1;
  return [
    ...nameCols,
    { header: labels.total, key: 'total', kind: 'int' },
    { header: labels.primary, key: 'primary', kind: 'int' },
    { header: `درصد ${labels.primary}`, key: 'primaryPct', kind: 'formula', formula: percentFormula(totalCol, totalCol + 1) },
    { header: labels.secondary, key: 'secondary', kind: 'int' },
    { header: labels.tertiary, key: 'tertiary', kind: 'int' },
    { header: labels.quaternary, key: 'quaternary', kind: 'int' },
    { header: 'پایه یازدهم', key: 'grade11', kind: 'int' },
    { header: 'اصلی یازدهم', key: 'grade11Primary', kind: 'int' },
    { header: 'رد یازدهم', key: 'grade11Rejected', kind: 'int' },
    { header: 'پایه دوازدهم', key: 'grade12', kind: 'int' },
    { header: 'اصلی دوازدهم', key: 'grade12Primary', kind: 'int' },
    { header: 'رد دوازدهم', key: 'grade12Rejected', kind: 'int' },
  ];
}

function processTerritoryValues(row: HqProcessTerritoryRow): Record<string, CellValue> {
  return {
    total: row.total,
    primary: row.primary,
    secondary: row.secondary,
    tertiary: row.tertiary,
    quaternary: row.quaternary,
    grade11: row.grade11 ?? 0,
    grade11Primary: row.grade11Primary ?? 0,
    grade11Rejected: row.grade11Rejected ?? 0,
    grade12: row.grade12 ?? 0,
    grade12Primary: row.grade12Primary ?? 0,
    grade12Rejected: row.grade12Rejected ?? 0,
  };
}

async function processTerritoryNamer(
  data: HqProcessRichAnalyticsBase,
  provinceNameByPath: Map<string, string>,
): Promise<{
  lookup: (path?: string | null) => string;
  provinceOf: (path?: string | null, fallback?: string | null) => string;
  regionOf: (path?: string | null, fallback?: string | null) => string;
}> {
  const paths = new Set<string>();
  for (const row of data.byProvince ?? []) if (row.provincePath) paths.add(row.provincePath);
  for (const row of data.byRegion ?? []) {
    if (row.provincePath) paths.add(row.provincePath);
    if (row.regionPath) paths.add(row.regionPath);
  }
  for (const row of data.bySchool ?? []) {
    if (row.provincePath) paths.add(row.provincePath);
    if (row.regionPath) paths.add(row.regionPath);
    if (row.schoolKey) paths.add(row.schoolKey);
  }
  let fetched: Record<string, string> = {};
  try {
    fetched = await getOrganNamesByPaths([...paths]);
  } catch {
    fetched = {};
  }
  const lookup = (path?: string | null) => {
    if (!path) return '—';
    const key = orgPathKey(path);
    return displayTerritory(
      provinceNameByPath.get(path) ||
        provinceNameByPath.get(key) ||
        fetched[key] ||
        fetched[path] ||
        catalogProvinceName(path),
      path,
    );
  };
  const provinceOf = (path?: string | null, fallback?: string | null) => {
    const row =
      (data.byProvince ?? []).find((item) => isOrgPathEqual(item.provincePath, path) || isOrgPathEqual(item.provincePath, fallback)) ||
      longestOrgAncestor(data.byProvince ?? [], path, (item) => item.provincePath) ||
      longestOrgAncestor(data.byProvince ?? [], fallback, (item) => item.provincePath);
    return lookup(row?.provincePath || path || fallback);
  };
  const regionOf = (path?: string | null, fallback?: string | null) => {
    const row =
      (data.byRegion ?? []).find((item) => isOrgPathEqual(item.regionPath, path) || isOrgPathEqual(item.regionPath, fallback)) ||
      longestOrgAncestor(data.byRegion ?? [], path, (item) => item.regionPath) ||
      longestOrgAncestor(data.byRegion ?? [], fallback, (item) => item.regionPath);
    return lookup(row?.regionPath || path);
  };
  return { lookup, provinceOf, regionOf };
}

export async function downloadProcessAnalyticsWorkbook(input: {
  title: string;
  fileBase: string;
  data: HqProcessRichAnalyticsBase & Record<string, unknown>;
  labels: HqProcessTerritoryMetricLabels;
  provinceNameByPath: Map<string, string>;
  provinceFilterLabel: string;
  statTiles: Array<{ title: string; value: number; subtitle?: string }>;
  timeSeriesLabel: string;
  bucket: string;
  distributionTitles?: Record<string, { title: string }>;
  statusLabel?: (key: string) => string;
  guideNotes?: string[];
}): Promise<void> {
  const w = input.data.window;
  const names = await processTerritoryNamer(input.data, input.provinceNameByPath);
  const headline: Metric[] = input.statTiles.map((tile) => ({
    label: tile.title,
    value: tile.value,
    kind: Number.isInteger(tile.value) ? 'int' : 'decimal',
  }));
  const groups = new Map<string, Array<{ title: string; count: number }>>();
  for (const row of input.data.distributions ?? []) {
    const list = groups.get(row.dimension) ?? [];
    list.push({ title: row.label || row.key, count: row.count });
    groups.set(row.dimension, list);
  }
  const distributionSheets: ProSheet[] = [...groups.entries()].map(([dimension, rows]) => {
    const title = input.distributionTitles?.[dimension]?.title ?? dimension;
    return countSheet(title.slice(0, 31), title, rows);
  });
  const province: ProSheet = {
    name: 'استان',
    title: 'تفکیک استان',
    columns: processTerritoryColumns(input.labels, territoryBaseColumns('استان', 'مسیر')),
    rows: [...(input.data.byProvince ?? [])]
      .sort((a, b) => b.total - a.total)
      .map((row) => ({
        name: names.lookup(row.provincePath),
        code: row.provincePath,
        ...processTerritoryValues(row),
      })),
  };
  const region: ProSheet = {
    name: 'منطقه',
    title: 'تفکیک منطقه — استان از مسیر سازمانی والد است',
    columns: processTerritoryColumns(input.labels, [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      { header: 'منطقه', key: 'name', kind: 'text', width: 28 },
      { header: 'مسیر منطقه', key: 'code', kind: 'text', width: 28 },
    ]),
    rows: [...(input.data.byRegion ?? [])]
      .sort((a, b) => b.total - a.total)
      .map((row) => ({
        province: names.provinceOf(row.provincePath, row.regionPath),
        name: names.lookup(row.regionPath),
        code: row.regionPath ?? '',
        ...processTerritoryValues(row),
      })),
  };
  const school: ProSheet = {
    name: 'مدرسه',
    title: 'تفکیک مدرسه — استان و منطقه از سلسله‌مراتب مسیر سازمانی',
    columns: processTerritoryColumns(input.labels, [
      { header: 'استان', key: 'province', kind: 'text', width: 22 },
      { header: 'منطقه', key: 'region', kind: 'text', width: 22 },
      { header: 'مدرسه', key: 'name', kind: 'text', width: 28 },
      { header: 'شناسه مدرسه', key: 'code', kind: 'text', width: 24 },
    ]),
    rows: [...(input.data.bySchool ?? [])]
      .sort((a, b) => b.total - a.total)
      .map((row) => ({
        province: names.provinceOf(row.provincePath || row.regionPath, row.schoolKey),
        region: names.regionOf(row.regionPath, row.schoolKey),
        name: names.lookup(row.schoolKey),
        code: row.schoolKey ?? '',
        ...processTerritoryValues(row),
      })),
  };
  const trend = timeSheet(
    (input.data.timeBuckets ?? []).map((row) => ({ start: row.start, count: row.total })),
    input.bucket,
    input.timeSeriesLabel,
  );
  const metaNotes = ((input.data.meta as { notesFa?: string[] } | undefined)?.notesFa ?? []).concat(input.guideNotes ?? []);
  const L = input.labels;
  const procSpecs: Analysis[] = [
    { kind: 'rate', header: `درصد ${L.secondary}`, part: 'secondary', total: 'total' },
    { kind: 'rate', header: `درصد ${L.tertiary}`, part: 'tertiary', total: 'total' },
    { kind: 'rate', header: `درصد ${L.quaternary}`, part: 'quaternary', total: 'total' },
    { kind: 'rate', header: `درصد ${L.primary} یازدهم`, part: 'grade11Primary', total: 'grade11' },
    { kind: 'rate', header: `درصد ${L.primary} دوازدهم`, part: 'grade12Primary', total: 'grade12' },
    { kind: 'share', header: `سهم از کل ${L.total}`, part: 'total' },
    { kind: 'share', header: `سهم از کل ${L.primary}`, part: 'primary' },
    { kind: 'rank', header: `رتبهٔ ${L.total}`, part: 'total' },
    { kind: 'rank', header: `رتبهٔ ${L.primary}`, part: 'primary' },
  ];
  addAnalysis(province, procSpecs);
  addAnalysis(region, procSpecs);
  addAnalysis(school, procSpecs);
  addRemain(province, [{ header: `مانده تا ${L.primary}`, total: 'total', part: 'primary' }]);
  addRemain(region, [{ header: `مانده تا ${L.primary}`, total: 'total', part: 'primary' }]);
  addRemain(school, [{ header: `مانده تا ${L.primary}`, total: 'total', part: 'primary' }]);
  const rollup = (() => {
    const map = new Map<string, { regions: Set<string>; schools: number; schoolsDone: number; total: number; primary: number }>();
    const get = (name: string) => {
      const hit = map.get(name) ?? { regions: new Set<string>(), schools: 0, schoolsDone: 0, total: 0, primary: 0 };
      map.set(name, hit);
      return hit;
    };
    for (const row of school.rows) {
      const hit = get(String(row.province ?? '—'));
      hit.regions.add(String(row.region ?? ''));
      hit.schools += 1;
      if (Number(row.total) > 0 && Number(row.primary) >= Number(row.total)) hit.schoolsDone += 1;
      hit.total += Number(row.total) || 0;
      hit.primary += Number(row.primary) || 0;
    }
    return addAnalysis(
      {
        name: 'پوشش استان',
        title: `پوشش مدارس هر استان — مدرسهٔ کامل یعنی همهٔ ${L.total} آن ${L.primary} شده است`,
        columns: [
          { header: 'استان', key: 'title', kind: 'text', width: 24 },
          { header: 'تعداد منطقه', key: 'regions', kind: 'int' },
          { header: 'تعداد مدرسه', key: 'schools', kind: 'int' },
          { header: 'مدرسهٔ کامل', key: 'schoolsDone', kind: 'int' },
          { header: L.total, key: 'total', kind: 'int' },
          { header: L.primary, key: 'primary', kind: 'int' },
        ],
        rows: [...map.entries()]
          .map(([title, v]) => ({ title, regions: v.regions.size, schools: v.schools, schoolsDone: v.schoolsDone, total: v.total, primary: v.primary }))
          .sort((a, b) => b.total - a.total),
      },
      [
        { kind: 'rate', header: 'درصد مدرسهٔ کامل', part: 'schoolsDone', total: 'schools' },
        { kind: 'rate', header: `درصد ${L.primary}`, part: 'primary', total: 'total' },
        { kind: 'ratio', header: `میانگین ${L.total} هر مدرسه`, part: 'total', total: 'schools' },
        { kind: 'rank', header: `رتبهٔ ${L.primary}`, part: 'primary' },
      ],
    );
  })();
  const fact = school.rows.length ? school : region.rows.length ? region : province;
  const live = installTerritoryFilters({
    fact,
    fields: territoryFields(fact, { province: input.provinceFilterLabel }),
    scopeNotes: [
      { label: 'زمان تولید', value: input.data.generatedAt },
      { label: 'از تاریخ', value: w.from ?? 'بدون محدودیت' },
      { label: 'تا تاریخ', value: w.to ?? 'بدون محدودیت' },
      { label: 'تجمیع زمانی', value: bucketFa(String(w.bucket ?? input.bucket)) },
      { label: 'سال تحصیلی', value: w.academicYear ? yearLabel(String(w.academicYear)) : 'همه' },
      { label: 'محل اجرا', value: w.locationScope ? locationScopeDistributionLabel(String(w.locationScope), String(w.locationScope)) : 'همه' },
      { label: 'وضعیت گردش‌کار', value: w.workflowStatus ? (input.statusLabel?.(String(w.workflowStatus)) ?? String(w.workflowStatus)) : 'همه' },
    ],
  });
  const total = live.cached('total');
  const primary = live.cached('primary');
  const dashboard = mixedMetricsSheet('داشبورد', `${input.title} — ${NOTE}`, [
    { label: input.labels.total, value: total, kind: 'int', formula: live.sumFormula('total') },
    { label: input.labels.primary, value: primary, kind: 'int', formula: live.sumFormula('primary') },
    { label: `درصد ${input.labels.primary}`, value: total ? (100 * primary) / total : 0, kind: 'percent', formula: 'IF(B3=0,0,B4/B3)' },
    { label: input.labels.secondary, value: live.cached('secondary'), kind: 'int', formula: live.sumFormula('secondary') },
    { label: input.labels.tertiary, value: live.cached('tertiary'), kind: 'int', formula: live.sumFormula('tertiary') },
    { label: input.labels.quaternary, value: live.cached('quaternary'), kind: 'int', formula: live.sumFormula('quaternary') },
    { label: `درصد ${input.labels.secondary}`, value: total ? (100 * live.cached('secondary')) / total : 0, kind: 'percent', formula: 'IF(B3=0,0,B6/B3)' },
    { label: `درصد ${input.labels.tertiary}`, value: total ? (100 * live.cached('tertiary')) / total : 0, kind: 'percent', formula: 'IF(B3=0,0,B7/B3)' },
    { label: `درصد ${input.labels.quaternary}`, value: total ? (100 * live.cached('quaternary')) / total : 0, kind: 'percent', formula: 'IF(B3=0,0,B8/B3)' },
    { label: 'تعداد واحد دارای داده (ردیف‌های فیلترشده)', value: fact.rows.filter((row) => Number(row.total) > 0).length, kind: 'int', formula: live.countFormula('total', '">0"') },
    { label: `میانگین ${input.labels.total} هر واحد`, value: 0, kind: 'decimal', formula: 'IF(B12=0,0,B3/B12)' },
    { label: `واحدهای بدون هیچ ${input.labels.primary}`, value: fact.rows.filter((row) => Number(row.primary) === 0).length, kind: 'int', formula: live.countFormula('primary', '0') },
    ...headline.map((item) => ({ ...item, label: `${item.label} (محدودهٔ دریافت)` })),
  ]);
  const attention = attentionSheet(
    school.rows.length ? school.rows : region.rows,
    school.rows.length
      ? [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'region' },
          { header: 'مدرسه', key: 'name' },
        ]
      : [
          { header: 'استان', key: 'province' },
          { header: 'منطقه', key: 'name' },
        ],
    [
      { header: L.total, key: 'total' },
      { header: L.primary, key: 'primary' },
      { header: L.secondary, key: 'secondary' },
    ],
    [
      { reason: `داده دارد ولی هیچ ${L.primary} ندارد`, test: (row) => metricNumber(row, 'total') > 0 && metricNumber(row, 'primary') === 0 },
      { reason: `درصد ${L.primary} زیر ۲۰ درصد با حداقل ۱۰ مورد`, test: (row) => metricNumber(row, 'total') >= 10 && metricNumber(row, 'primary') / metricNumber(row, 'total') < 0.2 },
    ],
  );
  const sheets = [
    dashboard,
    ...live.sheets,
    attention,
    ...distributionSheets,
    province,
    ...(school.rows.length ? [rollup] : []),
    region,
    school,
    trend,
    ...looseSheets(input.data, input.statusLabel),
    notesSheet(metaNotes),
  ].filter(keepSheet);
  const smallPies = distributionSheets.filter((sheet) => sheet.rows.length >= 2 && sheet.rows.length <= 8).slice(0, 4);
  const charts = placeDashboardCharts([
    { title: input.timeSeriesLabel, kind: 'line' as const, dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'count', title: input.timeSeriesLabel }] },
    ...smallPies.map((sheet) => namedCountChart(sheet.name, sheet.title, 'pie' as const)),
    ...distributionSheets.filter((sheet) => !smallPies.includes(sheet)).map((sheet) => namedCountChart(sheet.name, sheet.title, 'bar' as const)),
    { title: `روند تجمعی — ${input.timeSeriesLabel}`, kind: 'line' as const, dataSheet: 'روند زمانی', categoryKey: 'label', series: [{ key: 'cum', title: 'تجمعی' }] },
    { title: `استان‌ها — ${L.total} و ${L.primary}`, kind: 'col' as const, dataSheet: 'استان', categoryKey: 'name', series: [{ key: 'total', title: L.total }, { key: 'primary', title: L.primary }, { key: 'secondary', title: L.secondary }, { key: 'tertiary', title: L.tertiary }], maxRows: 31 },
    { title: 'پوشش مدارس هر استان', kind: 'col' as const, dataSheet: 'پوشش استان', categoryKey: 'title', series: [{ key: 'schools', title: 'تعداد مدرسه' }, { key: 'schoolsDone', title: 'مدرسهٔ کامل' }], maxRows: 31 },
    { title: `۲۰ مدرسهٔ اول — ${L.total}`, kind: 'bar' as const, dataSheet: 'مدرسه', categoryKey: 'name', series: [{ key: 'total', title: L.total }, { key: 'primary', title: L.primary }], maxRows: 20 },
  ].filter((chart) => sheets.some((sheet) => sheet.name === chart.dataSheet && sheet.rows.length > 0)));
  await downloadProfessionalWorkbook(`${input.fileBase}-${ymd()}.xlsx`, { title: input.title, sheets, charts });
}

export async function downloadDetailTableWorkbook(input: {
  fileName: string;
  title: string;
  sheetName: string;
  columns: ProColumn[];
  rows: Array<Record<string, CellValue>>;
  categoryKey: string;
  series: ProChart['series'];
  analysis?: Analysis[];
}): Promise<void> {
  const sheet = addAnalysis(
    { name: input.sheetName, title: input.title, columns: input.columns, rows: input.rows },
    input.analysis ?? [],
  );
  const doc: ProWorkbook = {
    title: input.title,
    sheets: [sheet],
    charts: input.rows.length
      ? placeDashboardCharts([
          { title: input.title, kind: 'col', dataSheet: input.sheetName, categoryKey: input.categoryKey, series: input.series, maxRows: 31 },
          {
            title: `۲۰ ردیف اول — ${input.series[0]?.title ?? ''}`,
            kind: 'bar',
            dataSheet: input.sheetName,
            categoryKey: input.categoryKey,
            series: input.series.slice(0, 1),
            maxRows: 20,
          },
        ])
      : [],
  };
  await downloadProfessionalWorkbook(input.fileName, doc);
}

export type PermitDetailExcelRow = {
  title: string;
  unitCode?: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  managerPending?: number;
  regionReview?: number;
  provinceReview?: number;
  hqReview?: number;
  workflowOther?: number;
  inWorkflow: number;
};

export async function downloadPermitDetailWorkbook(rows: PermitDetailExcelRow[], kind: 'province' | 'region' | 'school'): Promise<void> {
  const titleKey = kind === 'province' ? 'استان' : kind === 'region' ? 'منطقه' : 'مدرسه';
  await downloadDetailTableWorkbook({
    fileName: `hq-internship-detail-${kind}-${ymd()}.xlsx`,
    title: `جدول تفصیلی مجوز — ${titleKey}`,
    sheetName: titleKey,
    categoryKey: 'title',
    series: [
      { key: 'issued', title: 'صادرشده' },
      { key: 'rejected', title: 'رد شده' },
      { key: 'inWorkflow', title: 'در گردش' },
    ],
    analysis: [
      { kind: 'rate', header: 'درصد رد', part: 'rejected', total: 'permitRequests' },
      { kind: 'rate', header: 'درصد در گردش‌کار', part: 'inWorkflow', total: 'permitRequests' },
      { kind: 'rate', header: 'درصد اصلاح مدیر', part: 'managerPending', total: 'permitRequests' },
      { kind: 'share', header: 'سهم از کل درخواست', part: 'permitRequests' },
      { kind: 'share', header: 'سهم از کل صادره', part: 'issued' },
      { kind: 'rank', header: 'رتبهٔ درخواست', part: 'permitRequests' },
      { kind: 'rank', header: 'رتبهٔ صدور', part: 'issued' },
    ],
    columns: [
      { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
      { header: titleKey, key: 'title', kind: 'text', width: 28 },
      { header: kind === 'school' ? 'کد مدرسه' : 'کد واحد', key: 'code', kind: 'text' },
      { header: 'درخواست مجوز', key: 'permitRequests', kind: 'int' },
      { header: 'صادرشده', key: 'issued', kind: 'int' },
      { header: 'درصد صدور', key: 'pct', kind: 'formula', formula: percentFormula(4, 5) },
      { header: 'رد شده', key: 'rejected', kind: 'int' },
      { header: 'اصلاح مدیر', key: 'managerPending', kind: 'int' },
      { header: 'بررسی منطقه', key: 'regionReview', kind: 'int' },
      { header: 'بررسی استان', key: 'provinceReview', kind: 'int' },
      { header: 'بررسی ستاد', key: 'hqReview', kind: 'int' },
      { header: 'سایر مراحل', key: 'workflowOther', kind: 'int' },
      { header: 'در گردش‌کار', key: 'inWorkflow', kind: 'int' },
    ],
    rows: rows.map((row, index) => ({
      idx: index + 1,
      title: row.title,
      code: row.unitCode ?? '',
      permitRequests: row.permitRequests,
      issued: row.issued,
      rejected: row.rejected,
      managerPending: row.managerPending ?? 0,
      regionReview: row.regionReview ?? 0,
      provinceReview: row.provinceReview ?? 0,
      hqReview: row.hqReview ?? 0,
      workflowOther: row.workflowOther ?? 0,
      inWorkflow: row.inWorkflow,
    })),
  });
}

export type LocationDetailExcelRow = {
  title: string;
  unitCode?: string;
  registrations: number;
  approved: number;
  returned: number;
  submittedPending: number;
  inReview: number;
};

export async function downloadLocationDetailWorkbook(rows: LocationDetailExcelRow[], kind: 'province' | 'region' | 'school'): Promise<void> {
  const titleKey = kind === 'province' ? 'استان' : kind === 'region' ? 'منطقه' : 'مدرسه';
  await downloadDetailTableWorkbook({
    fileName: `hq-location-detail-${kind}-${ymd()}.xlsx`,
    title: `جدول تفصیلی ثبت محل — ${titleKey}`,
    sheetName: titleKey,
    categoryKey: 'title',
    series: [
      { key: 'approved', title: 'تأیید' },
      { key: 'returned', title: 'بازگشت' },
      { key: 'submittedPending', title: 'در انتظار' },
    ],
    analysis: [
      { kind: 'rate', header: 'درصد بازگشت', part: 'returned', total: 'registrations' },
      { kind: 'rate', header: 'درصد در انتظار', part: 'submittedPending', total: 'registrations' },
      { kind: 'rate', header: 'درصد در جریان', part: 'inReview', total: 'registrations' },
      { kind: 'share', header: 'سهم از کل درخواست', part: 'registrations' },
      { kind: 'share', header: 'سهم از کل تأیید', part: 'approved' },
      { kind: 'rank', header: 'رتبهٔ درخواست', part: 'registrations' },
      { kind: 'rank', header: 'رتبهٔ تأیید', part: 'approved' },
    ],
    columns: [
      { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
      { header: titleKey, key: 'title', kind: 'text', width: 28 },
      { header: kind === 'school' ? 'کد مدرسه' : 'کد واحد', key: 'code', kind: 'text' },
      { header: 'درخواست', key: 'registrations', kind: 'int' },
      { header: 'تأیید شده', key: 'approved', kind: 'int' },
      { header: 'درصد تأیید', key: 'pct', kind: 'formula', formula: percentFormula(4, 5) },
      { header: 'بازگشت', key: 'returned', kind: 'int' },
      { header: 'در انتظار', key: 'submittedPending', kind: 'int' },
      { header: 'در جریان', key: 'inReview', kind: 'int' },
    ],
    rows: rows.map((row, index) => ({
      idx: index + 1,
      title: row.title,
      code: row.unitCode ?? '',
      registrations: row.registrations,
      approved: row.approved,
      returned: row.returned,
      submittedPending: row.submittedPending,
      inReview: row.inReview,
    })),
  });
}

export type ProcessDetailExcelRow = {
  title: string;
  unitCode?: string;
  total: number;
  primary: number;
  secondary: number;
  tertiary: number;
  quaternary: number;
};

export async function downloadProcessDetailWorkbook(
  rows: ProcessDetailExcelRow[],
  kind: 'province' | 'region' | 'school',
  labels: HqProcessTerritoryMetricLabels,
  fileBase: string,
): Promise<void> {
  const titleKey = kind === 'province' ? 'استان' : kind === 'region' ? 'منطقه' : 'مدرسه';
  await downloadDetailTableWorkbook({
    fileName: `${fileBase}-table-${kind}-${ymd()}.xlsx`,
    title: `جدول تفصیلی — ${titleKey}`,
    sheetName: titleKey,
    categoryKey: 'title',
    series: [
      { key: 'primary', title: labels.primary },
      { key: 'secondary', title: labels.secondary },
      { key: 'tertiary', title: labels.tertiary },
    ],
    analysis: [
      { kind: 'rate', header: `درصد ${labels.secondary}`, part: 'secondary', total: 'total' },
      { kind: 'rate', header: `درصد ${labels.tertiary}`, part: 'tertiary', total: 'total' },
      { kind: 'rate', header: `درصد ${labels.quaternary}`, part: 'quaternary', total: 'total' },
      { kind: 'share', header: `سهم از کل ${labels.total}`, part: 'total' },
      { kind: 'share', header: `سهم از کل ${labels.primary}`, part: 'primary' },
      { kind: 'rank', header: `رتبهٔ ${labels.total}`, part: 'total' },
      { kind: 'rank', header: `رتبهٔ ${labels.primary}`, part: 'primary' },
    ],
    columns: [
      { header: 'ردیف', key: 'idx', kind: 'int', width: 8 },
      { header: titleKey, key: 'title', kind: 'text', width: 28 },
      { header: kind === 'school' ? 'کد مدرسه' : 'کد واحد', key: 'code', kind: 'text' },
      { header: labels.total, key: 'total', kind: 'int' },
      { header: labels.primary, key: 'primary', kind: 'int' },
      { header: `درصد ${labels.primary}`, key: 'pct', kind: 'formula', formula: percentFormula(4, 5) },
      { header: labels.secondary, key: 'secondary', kind: 'int' },
      { header: labels.tertiary, key: 'tertiary', kind: 'int' },
      { header: labels.quaternary, key: 'quaternary', kind: 'int' },
    ],
    rows: rows.map((row, index) => ({
      idx: index + 1,
      title: row.title,
      code: row.unitCode ?? '',
      total: row.total,
      primary: row.primary,
      secondary: row.secondary,
      tertiary: row.tertiary,
      quaternary: row.quaternary,
    })),
  });
}
