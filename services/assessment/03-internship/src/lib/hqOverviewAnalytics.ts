/**
 * گزارش جامع تحلیلی کارورزی (ستاد / استان / منطقه) — تجمیع سروری KPI و قلمرو.
 * Fail-closed: قلمرو از session؛ فیلترهای کلاینت فقط برای باریک‌کردن داخل همان قلمرو.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  fetchHqInternshipRegionSchoolBreakdown,
  fetchHqInternshipReportAggregates,
  fetchHqInternshipTerritoryBreakdown,
} from './hqInternshipAnalyticsAggregate.js';
import {
  fetchHqLocationRegionSchoolBreakdown,
  fetchHqLocationReportAggregates,
  fetchHqLocationTerritoryBreakdown,
} from './hqLocationAnalyticsAggregate.js';
import {
  buildHqClassificationAnalyticsReport,
  fetchHqClassificationArtTeachersByMajor,
  fetchHqClassificationArtTeachersTerritoryBreakdown,
  fetchHqClassificationTerritoryBreakdown,
  type HqArtTeacherTerritoryRow,
} from './hqClassificationAnalytics.js';
import { buildHqStaffAssignmentAnalyticsReport } from './hqStaffAssignmentAnalytics.js';
import { buildHqGradeCertificateAnalyticsReport } from './hqGradeCertificateAnalytics.js';
import { summarizeDailyReports } from './dailyReportsRepo.js';
import { countWorkplaces, type ListWorkplacesScope } from './workplacesRepo.js';
import { getMajorLabelsByIds } from './majorInternshipCatalogRepo.js';
import { fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { territoryDisplayTitle } from './monitoringTerritoryPresentation.js';
import {
  assertInternshipTerritoryPathsAllowed,
  resolveTerritoryReportScope,
} from './internshipTerritoryReportAccess.js';
import { normalizeOrgPath } from './orgPath.js';
import { buildTerritoryOrgPrefixSql } from './hqProcessAnalyticsQuery.js';
import { SQL_IS_ISSUED, SQL_SCHOOL_KEY } from './hqInternshipAnalyticsQuery.js';
import { resolvePermitGenderFromSchoolOrgans } from './hqPermitSchoolGenderEnrichment.js';
import { resolveClassificationGenderFromSchoolOrgans } from './hqClassificationSchoolGenderEnrichment.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  return Number(v) || 0;
}

export type OverviewPermitClassificationProgress = {
  /** مجوزهای صادرشده — جامعهٔ ورودی مرحلهٔ کلاس‌بندی */
  issuedTotal: number;
  /** از همان مجوزها، مواردی که کلاس‌بندی کامل شده است */
  classifiedFromIssued: number;
};

const EMPTY_PERMIT_CLASSIFICATION_PROGRESS: OverviewPermitClassificationProgress = {
  issuedTotal: 0,
  classifiedFromIssued: 0,
};

/**
 * پیشرفت کلاس‌بندی نسبت به مجوز صادرشده:
 * کل = مجوزهای صادرشده؛ انجام‌شده = مجوزهایی با کلاس operational و classification_complete.
 * فیلتر نوع مدرسه = base-entity (مثل گزارش مجوز)، نه form_data خالی.
 */
export async function fetchHqOverviewPermitClassificationProgress(
  req: AuthenticatedRequest,
  input: {
    territoryOrgPrefix: string | null;
    academicYear: string | null;
    locationScope: string | null;
    periodType: string | null;
    studentGender: string | null;
    majorId: string | null;
  },
): Promise<OverviewPermitClassificationProgress> {
  const genderNorm =
    input.studentGender === 'male' || input.studentGender === 'female' || input.studentGender === 'both'
      ? input.studentGender
      : null;
  let schoolOrgPaths: string[] | null = null;
  if (genderNorm) {
    const schoolGender = await resolvePermitGenderFromSchoolOrgans(
      req,
      {
        from: null,
        to: null,
        territoryOrgPrefix: input.territoryOrgPrefix,
        academicYear: input.academicYear,
        periodType: input.periodType,
        locationScope: input.locationScope,
        majorId: input.majorId,
      },
      genderNorm,
    );
    schoolOrgPaths = schoolGender.matchingSchoolPaths;
  }

  const params: unknown[] = [];
  let p = 1;
  const clauses: string[] = [
    `submitted_at IS NOT NULL`,
    `${SQL_SCHOOL_KEY} <> 'نامشخص'`,
    `(${SQL_IS_ISSUED})`,
    `NULLIF(BTRIM(instance_id), '') IS NOT NULL`,
  ];

  const terrPrefix = String(input.territoryOrgPrefix ?? '').trim();
  if (terrPrefix) {
    clauses.push(`${SQL_SCHOOL_KEY} ILIKE ($${p}::text || '%')`);
    params.push(terrPrefix);
    p += 1;
  }
  if (input.academicYear) {
    clauses.push(`BTRIM(COALESCE(form_data->>'academicYear', '')) = $${p}`);
    params.push(input.academicYear);
    p += 1;
  }
  if (input.periodType === 'summer' || input.periodType === 'during_year') {
    clauses.push(`BTRIM(COALESCE(period_type, form_data->>'periodType', '')) = $${p}`);
    params.push(input.periodType);
    p += 1;
  }
  if (input.locationScope === 'inside_school' || input.locationScope === 'outside_school') {
    clauses.push(`BTRIM(COALESCE(location_scope, form_data->>'locationScope', '')) = $${p}`);
    params.push(input.locationScope);
    p += 1;
  }
  if (schoolOrgPaths != null) {
    const paths = [...new Set(schoolOrgPaths.map((x) => str(x)).filter(Boolean))];
    if (!paths.length) {
      return { issuedTotal: 0, classifiedFromIssued: 0 };
    }
    clauses.push(`${SQL_SCHOOL_KEY} = ANY($${p}::text[])`);
    params.push(paths);
    p += 1;
  }
  if (input.majorId) {
    clauses.push(`BTRIM(COALESCE(form_data->>'major', '')) = $${p}`);
    params.push(input.majorId);
    p += 1;
  }

  /**
   * یک‌بار scan مجوز + join به کلاس‌های کامل (نه EXISTS هم‌بستهٔ per-row که روی کل کشور تایم‌اوت می‌شد).
   */
  const result = await query<{ issued_total: number; classified_done: number }>(
    `
    WITH issued AS (
      SELECT DISTINCT ON (BTRIM(instance_id))
        BTRIM(instance_id) AS instance_id,
        BTRIM(COALESCE(case_id::text, '')) AS case_id,
        BTRIM(COALESCE(item_id::text, '')) AS item_id
      FROM internship.permit_requests
      WHERE ${clauses.join(' AND ')}
      ORDER BY BTRIM(instance_id)
    ),
    complete_classes AS (
      SELECT DISTINCT
        BTRIM(oc.course_permission_id) AS course_permission_id,
        CASE
          WHEN position(':' IN BTRIM(oc.course_permission_id)) > 0
            THEN split_part(BTRIM(oc.course_permission_id), ':', 1)
          ELSE ''
        END AS case_id,
        CASE
          WHEN position(':' IN BTRIM(oc.course_permission_id)) > 0
            THEN split_part(BTRIM(oc.course_permission_id), ':', 2)
          ELSE ''
        END AS item_id
      FROM internship.operational_classes oc
      WHERE oc.status NOT IN ('archived', 'deleted')
        AND oc.classification_complete = true
        AND NULLIF(BTRIM(COALESCE(oc.course_permission_id, '')), '') IS NOT NULL
    ),
    matched AS (
      SELECT DISTINCT i.instance_id
      FROM issued i
      INNER JOIN complete_classes oc
        ON oc.course_permission_id = i.instance_id
        OR (
          i.case_id <> ''
          AND i.item_id <> ''
          AND (
            oc.course_permission_id = i.case_id || ':' || i.item_id
            OR (oc.case_id = i.case_id AND oc.item_id = i.item_id)
          )
        )
    )
    SELECT
      (SELECT COUNT(*)::int FROM issued) AS issued_total,
      (SELECT COUNT(*)::int FROM matched) AS classified_done
    `,
    params,
  );

  const row = result.rows[0];
  return {
    issuedTotal: num(row?.issued_total),
    classifiedFromIssued: num(row?.classified_done),
  };
}

export type HqOverviewAnalyticsFilters = {
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  orgType: string | null;
  grade: string | null;
  majorId: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
};

export type OverviewKpi = {
  id: string;
  label: string;
  value: number;
  format: 'number' | 'percent';
};

export type OverviewProcessRow = {
  key: 'location' | 'permit' | 'classification' | 'staff_assignment' | 'grade_certificate';
  label: string;
  completed: number;
  incomplete: number;
  total: number;
  completedLabel: string;
  incompleteLabel: string;
};

/** مرحلهٔ قیف بین‌فرایندی گزارش عملکردی */
export type OverviewPerformanceFunnelStep = {
  key: string;
  label: string;
  value: number;
  /** واحد شمارش این مرحله (نفر / مجوز / کلاس / …) */
  unitLabel: string;
  prevKey: string | null;
  prevLabel: string | null;
  prevValue: number | null;
  /** درصد نسبت به مرحلهٔ قبل؛ فقط وقتی واحد هر دو مرحله یکی باشد */
  fromPrevPct: number | null;
  /** جملهٔ مقایسه با مرحلهٔ قبل، فقط برای دو مرحله با واحد یکسان */
  compareSentence: string | null;
};

export type OverviewTerritoryRow = {
  id: string;
  name: string;
  path: string;
  parentPath?: string;
  classes: number;
  students: number;
  placed: number;
  classified: number;
  permitsIssued: number;
  gradesRecorded: number;
};

export type OverviewComposition = {
  gender: Array<{ key: string; name: string; value: number }>;
  orgType: Array<{ key: string; name: string; value: number }>;
  locationScope: Array<{ key: string; name: string; value: number }>;
  periodType: Array<{ key: string; name: string; value: number }>;
  majors: Array<{ key: string; name: string; code: string; value: number }>;
  /** هنرآموزان (supervisor) به تفکیک رشته */
  artTeacherMajors: Array<{ key: string; name: string; code: string; value: number }>;
};

/** ردیف قلمرو برای کاوش رشته (دانش‌آموز / هنرآموز) */
export type OverviewMajorTerritoryRow = {
  id: string;
  name: string;
  path: string;
  parentPath?: string;
  value: number;
};

/** وضعیت ارسال نمرات به سیدا — شمارش هنرجو روی پروفایل‌های تأیید نهایی مدیر */
export type OverviewSidaGradeExport = {
  /** پایه: هنرجویان فعال در کلاس‌های با تأیید نهایی نمره */
  baseStudents: number;
  sent: number;
  failed: number;
  awaiting: number;
};

export type OverviewDashboardData = {
  generatedAt: string;
  kpis: OverviewKpi[];
  processes: OverviewProcessRow[];
  /** متریک‌های انجام‌شده/کل برای صفحهٔ جداگانهٔ گزارش عملکردی */
  performanceProcesses: OverviewProcessRow[];
  /** قیف بین‌مراحل: تعیین محل → مجوز → کلاس‌بندی → نمره */
  performanceFunnel: OverviewPerformanceFunnelStep[];
  territories: OverviewTerritoryRow[];
  detailTables: {
    province: OverviewTerritoryRow[];
    region: OverviewTerritoryRow[];
    school: OverviewTerritoryRow[];
  };
  /** تفکیک هنرآموز بر اساس قلمرو (با فیلتر رشته در صورت وجود) */
  artTeacherDetailTables: {
    province: OverviewMajorTerritoryRow[];
    region: OverviewMajorTerritoryRow[];
    school: OverviewMajorTerritoryRow[];
  };
  composition: OverviewComposition;
  sidaGradeExport: OverviewSidaGradeExport;
  scopeLevel: 'country' | 'province' | 'region';
  notes: string[];
};

/**
 * performance — کارت‌های گزارش عملکردی
 * shell — KPI/فرایند/ترکیب سریع برای اولین نقاشی گزارش جامع (بدون جدول قلمرو)
 * summary — کاملِ داشبورد جامع شامل جداول/نقشه
 * full — summary + کاوش رشته/هنرآموز
 */
export type HqOverviewBuildMode = 'full' | 'summary' | 'shell' | 'performance';

/** کارت‌های گزارش عملکردی — برای بارگذاری پیش‌روندهٔ جداگانه */
export type HqPerformanceCardKey =
  | 'location'
  | 'permit'
  | 'classification'
  | 'staff_educational'
  | 'staff_admin'
  | 'grade';

export const HQ_PERFORMANCE_CARD_KEYS: readonly HqPerformanceCardKey[] = [
  'location',
  'permit',
  'classification',
  'staff_educational',
  'staff_admin',
  'grade',
] as const;

const PERFORMANCE_CARD_LABEL: Record<HqPerformanceCardKey, string> = {
  location: 'ثبت محل',
  permit: 'مجوزها',
  classification: 'کلاس‌بندی‌ها',
  staff_educational: 'پرسنل آموزشی',
  staff_admin: 'پرسنل اداری',
  grade: 'ثبت نمرات (دانش‌آموز)',
};

export function parseHqPerformanceCardKey(raw: unknown): HqPerformanceCardKey | null {
  const v = String(raw ?? '')
    .trim()
    .toLowerCase();
  return (HQ_PERFORMANCE_CARD_KEYS as readonly string[]).includes(v)
    ? (v as HqPerformanceCardKey)
    : null;
}

export type HqOverviewBuildOptions = {
  mode?: HqOverviewBuildMode;
  /** فقط یک کارت عملکردی — کوئری‌های غیرلازم skip می‌شوند */
  performanceCard?: HqPerformanceCardKey | null;
};

const EMPTY_SIDA_GRADE_EXPORT: OverviewSidaGradeExport = {
  baseStudents: 0,
  sent: 0,
  failed: 0,
  awaiting: 0,
};

/**
 * تجمیع هنرجو بر اساس نتیجهٔ ارسال نمره به سیدا.
 * پایه = هنرجویان active کلاس‌بندی‌شده (همان جامعهٔ «انتخاب واحد / ورود به دوره» در کارورزی).
 */
export async function fetchHqOverviewSidaGradeExportStats(input: {
  territoryOrgPrefix: string | null;
  academicYear: string | null;
  locationScope: string | null;
  periodType: string | null;
  grade: string | null;
  majorId: string | null;
}): Promise<OverviewSidaGradeExport> {
  const params: unknown[] = [];
  let p = 1;
  const clauses: string[] = [
    `oc.status NOT IN ('archived', 'deleted')`,
    `oc.classification_complete = true`,
    `ocs.status = 'active'`,
  ];

  const territory = buildTerritoryOrgPrefixSql(`NULLIF(BTRIM(oc.school_org_path), '')`, input.territoryOrgPrefix, p);
  if (territory.sql) {
    clauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }
  if (input.academicYear) {
    clauses.push(`NULLIF(BTRIM(oc.academic_year), '') = $${p}`);
    params.push(input.academicYear);
    p += 1;
  }
  if (input.locationScope === 'inside_school' || input.locationScope === 'outside_school') {
    clauses.push(`oc.location_scope = $${p}`);
    params.push(input.locationScope);
    p += 1;
  }
  if (input.periodType === 'summer' || input.periodType === 'during_year') {
    clauses.push(`oc.period_type = $${p}`);
    params.push(input.periodType);
    p += 1;
  }
  if (input.grade === '10' || input.grade === '11' || input.grade === '12') {
    clauses.push(`BTRIM(COALESCE(oc.grade, '')) = $${p}`);
    params.push(input.grade);
    p += 1;
  }
  if (input.majorId) {
    clauses.push(`NULLIF(BTRIM(oc.major), '') = $${p}`);
    params.push(input.majorId);
    p += 1;
  }

  const r = await query<{
    base_students: string;
    sent: string;
    failed: string;
    awaiting: string;
  }>(
    `SELECT
       COUNT(*)::text AS base_students,
       COUNT(*) FILTER (WHERE g.sida_sent_at IS NOT NULL)::text AS sent,
       COUNT(*) FILTER (
         WHERE g.sida_sent_at IS NULL
           AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NOT NULL
       )::text AS failed,
       COUNT(*) FILTER (
         WHERE g.sida_sent_at IS NULL
           AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NULL
       )::text AS awaiting
     FROM internship.operational_class_students ocs
     INNER JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
     LEFT JOIN internship.class_student_grades g
       ON g.operational_class_id = oc.id
      AND g.student_user_id = ocs.student_user_id
     WHERE ${clauses.join(' AND ')}`,
    params,
  );

  const row = r.rows[0];
  return {
    baseStudents: num(row?.base_students),
    sent: num(row?.sent),
    failed: num(row?.failed),
    awaiting: num(row?.awaiting),
  };
}

function makeProcess(
  key: OverviewProcessRow['key'],
  label: string,
  completed: number,
  total: number,
  completedLabel: string,
  incompleteLabel: string,
): OverviewProcessRow {
  return {
    key,
    label,
    completed,
    incomplete: Math.max(0, total - completed),
    total,
    completedLabel,
    incompleteLabel,
  };
}

function formatFaCount(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('fa-IR');
}

/** قیف خروجی مراحل اصلی — مقایسهٔ عددی هر مرحله با مرحلهٔ قبل */
function buildPerformanceFunnel(
  steps: Array<{ key: string; label: string; value: number; unitLabel: string }>,
): OverviewPerformanceFunnelStep[] {
  return steps.map((step, index) => {
    const prev = index > 0 ? steps[index - 1] : null;
    const value = Math.max(0, num(step.value));
    const prevValue = prev ? Math.max(0, num(prev.value)) : null;
    const sameUnit = Boolean(prev && prev.unitLabel === step.unitLabel);
    const fromPrevPct =
      sameUnit && prevValue != null && prevValue > 0 ? Math.round((100 * value) / prevValue) : null;
    const compareSentence =
      prev && prevValue != null
        ? sameUnit
          ? `از ${formatFaCount(prevValue)} ${prev.label}، ${formatFaCount(value)} ${step.label}${
              fromPrevPct != null ? ` (${formatFaCount(fromPrevPct)}٪ نسبت به مرحلهٔ قبل)` : ''
            }.`
          : null
        : null;
    return {
      key: step.key,
      label: step.label,
      value,
      unitLabel: step.unitLabel,
      prevKey: prev?.key ?? null,
      prevLabel: prev?.label ?? null,
      prevValue,
      fromPrevPct,
      compareSentence,
    };
  });
}

function processStats(data: { overview?: Record<string, unknown>; summary?: Record<string, unknown>; byProvince?: Array<{ total?: number; primary?: number }> } | null): {
  total: number;
  primary: number;
  students: number;
} {
  if (!data) return { total: 0, primary: 0, students: 0 };
  const overview = (data.overview ?? data.summary ?? {}) as Record<string, unknown>;
  const total =
    num(overview.total ?? overview.totalProfiles ?? overview.profiles) ||
    (data.byProvince || []).reduce((s, r) => s + num(r.total), 0);
  const primary =
    num(overview.complete ?? overview.locked ?? overview.managerApproved ?? overview.primary) ||
    (data.byProvince || []).reduce((s, r) => s + num(r.primary), 0);
  const students = num(overview.totalStudents);
  return { total, primary, students };
}

type ClassificationCountRow = {
  total?: number;
  primary?: number;
  secondary?: number;
  tertiary?: number;
};

/** تعداد کل کلاس‌ها — هم‌تراز گزارش تخصصی (شامل پیش‌نویس؛ بدون archived/deleted) */
function classificationClassesTotal(row: ClassificationCountRow | null | undefined): number {
  if (!row) return 0;
  return num(row.total);
}

function workplacesScopeForPrefix(prefix: string | null): ListWorkplacesScope {
  const p = normalizeOrgPath(prefix || '');
  if (!p) return { kind: 'all' };
  return { kind: 'territory', orgPathPrefix: p };
}

function effectiveDataPrefix(
  sessionPrefix: string | null,
  provincePath: string,
  regionPath: string,
  schoolCode: string,
): string | null {
  const school = normalizeOrgPath(schoolCode);
  if (school) return school;
  const region = normalizeOrgPath(regionPath);
  if (region) return region;
  const province = normalizeOrgPath(provincePath);
  if (province) return province;
  return sessionPrefix ? normalizeOrgPath(sessionPrefix) : null;
}

export async function buildHqOverviewAnalyticsReport(
  req: AuthenticatedRequest,
  filters: HqOverviewAnalyticsFilters,
  options: HqOverviewBuildOptions = {},
): Promise<OverviewDashboardData> {
  const mode: HqOverviewBuildMode =
    options.mode === 'performance' || options.mode === 'summary' || options.mode === 'shell'
      ? options.mode
      : 'full';
  const isPerformance = mode === 'performance';
  const isShell = mode === 'shell';
  const performanceCard = isPerformance ? options.performanceCard || null : null;
  const wantPerfCard = (key: HqPerformanceCardKey) => !performanceCard || performanceCard === key;
  /** shell/performance: بدون جدول قلمرو سنگین */
  const skipTerritoryTables = isPerformance || isShell;
  const wantRichExplore = mode === 'full';

  const access = assertInternshipTerritoryPathsAllowed(req, {
    provincePath: filters.provincePath,
    regionPath: filters.regionPath,
    schoolCode: filters.schoolCode,
  });
  if (!access.ok) {
    const err = new Error(access.message) as Error & { status?: number };
    err.status = access.status;
    throw err;
  }

  const territoryScope = resolveTerritoryReportScope(req);
  if (territoryScope.actor === 'denied') {
    const err = new Error(
      'دسترسی گزارش قلمرویی برای نقش یا مسیر سازمانی شما تعریف نشده است',
    ) as Error & { status?: number };
    err.status = 403;
    throw err;
  }

  const dataPrefix = effectiveDataPrefix(
    territoryScope.orgPrefix,
    filters.provincePath,
    filters.regionPath,
    filters.schoolCode,
  );

  const periodType =
    filters.periodType === 'summer' || filters.periodType === 'during_year' ? filters.periodType : null;
  const locationScope =
    filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
      ? filters.locationScope
      : null;
  const studentGender =
    filters.studentGender === 'male' ||
    filters.studentGender === 'female' ||
    filters.studentGender === 'both'
      ? filters.studentGender
      : null;
  const orgType =
    filters.orgType === 'private' || filters.orgType === 'governmental' ? filters.orgType : null;
  const grade = filters.grade === '10' || filters.grade === '11' || filters.grade === '12' ? filters.grade : null;
  const academicYear = filters.academicYear;
  const majorId = filters.majorId;

  const classSchoolGender = studentGender
    ? await resolveClassificationGenderFromSchoolOrgans(
        req,
        {
          territoryOrgPrefix: dataPrefix,
          provincePath: '',
          regionPath: '',
          schoolCode: '',
          academicYear: academicYear || '',
          locationScope: locationScope || '',
          periodType: periodType || '',
          majorId: majorId || '',
          from: null,
          to: null,
        },
        studentGender,
      )
    : null;

  /**
   * فیلتر مشترک قلمرو/سال — پایهٔ همهٔ فرایندها.
   * فیلترهای کلاس‌محور (رشته، جنسیت مدرسه، محل اجرا، نوع دوره) فقط روی
   * کلاس‌بندی / مجوز / محل معنا دارند؛ روی تخصیص نیروی اداری اعمال نمی‌شوند.
   */
  const processFiltersBase = {
    territoryOrgPrefix: dataPrefix,
    provincePath: '',
    regionPath: '',
    schoolCode: '',
    academicYear: academicYear || '',
    workflowStatus: '',
    from: null as string | null,
    to: null as string | null,
  };

  const classificationFilters = {
    ...processFiltersBase,
    locationScope: locationScope || '',
    periodType: periodType || '',
    majorId: majorId || '',
    studentGender: studentGender || '',
    schoolOrgPaths: classSchoolGender?.matchingSchoolPaths ?? null,
  };

  /** فقط قلمرو + سال تحصیلی — بدون رشته / جنسیت / محل / دوره */
  const staffFilters = { ...processFiltersBase };

  /**
   * ثبت نمره — هم‌تراز پایهٔ سیدا و کلاس‌بندی برای فیلترهای کلاس‌محور:
   * محل اجرا، نوع دوره، رشته، پایه، نوع مدرسه (مسیر مدارس).
   */
  const gradeFilters = {
    ...processFiltersBase,
    locationScope: locationScope || '',
    periodType: periodType || '',
    majorId: majorId || '',
    grade: grade || '',
    studentGender: studentGender || '',
    schoolOrgPaths: classSchoolGender?.matchingSchoolPaths ?? null,
  };

  /** سازگاری با شاخه‌های هنرآموز کلاس‌بندی (همان فیلترهای کلاس‌محور) */
  const processFilters = classificationFilters;

  /**
   * فقط سطحی که الان در UI دیده می‌شود — با تغییر فیلتر دوباره لود می‌شود،
   * پس عدد همان سطح با قبل یکی است و کوئری bySchool(500) الکی روی کل کشور نمی‌رود.
   */
  const processTerritoryLevels: Array<'province' | 'region' | 'school'> = skipTerritoryTables
    ? []
    : filters.regionPath || majorId
      ? ['province', 'region', 'school']
      : filters.provincePath
        ? ['province', 'region']
        : ['province'];

  const notes: string[] = [];
  if (dataPrefix) {
    const sessionPrefix = territoryScope.orgPrefix ? normalizeOrgPath(territoryScope.orgPrefix) : '';
    if (sessionPrefix && dataPrefix !== sessionPrefix) {
      notes.push(`اعداد گزارش روی قلمرو فیلترشدهٔ «${dataPrefix}» (داخل محدودهٔ نشست) محاسبه شده‌اند.`);
    }
  }
  if (majorId || studentGender || locationScope || periodType) {
    notes.push(
      'شاخص‌های تخصیص عوامل اداری فقط با قلمرو و سال تحصیلی فیلتر می‌شوند؛ رشته، نوع مدرسه (جنسیت)، محل اجرا و نوع دوره روی این شاخص‌ها اعمال نمی‌شود.',
    );
  }

  const emptyRegionSchool = {
    regions: [] as Array<Record<string, number | string>>,
    schools: [] as Array<Record<string, number | string>>,
  };
  const emptyArtTeacherTerritory = {
    province: [] as HqArtTeacherTerritoryRow[],
    region: [] as HqArtTeacherTerritoryRow[],
    school: [] as HqArtTeacherTerritoryRow[],
  };

  const locationScopeOpt = isPerformance
    ? ('overview_summary' as const)
    : isShell
      ? ('overview_summary_majors' as const)
      : ('overview_with_provinces_majors' as const);
  const permitScopeOpt =
    isPerformance || isShell ? ('overview_summary' as const) : ('overview_with_provinces' as const);

  const wantKpiExtras = !isPerformance;
  const wantArtTeacherMajors = wantRichExplore;
  /** پایهٔ سیدا برای کارت محل و نمره */
  const wantSidaGrade =
    !isShell && (!isPerformance || wantPerfCard('location') || wantPerfCard('grade'));
  const wantPermitClassification = isPerformance && wantPerfCard('classification');
  const wantMajorNation = Boolean(majorId) && wantRichExplore;
  const wantArtTeacherTerritory = Boolean(majorId) && wantRichExplore;
  const wantLocationAgg = !isPerformance || wantPerfCard('location');
  /**
   * کارت تکی کلاس‌بندی فقط از progress مجوز→کلاس می‌خواند.
   * گزارش کامل کلاس‌بندی / agg مجوز جدا برای این کارت تکراری و عامل تایم‌اوت بود.
   */
  const wantPermitAgg =
    !isPerformance ||
    wantPerfCard('permit') ||
    (wantPerfCard('classification') && !performanceCard);
  const wantClassificationReport =
    !isPerformance ||
    wantPerfCard('staff_educational') ||
    (wantPerfCard('classification') && !performanceCard);
  const wantStaffReport = !isPerformance || wantPerfCard('staff_admin');
  const wantGradeReport = !isPerformance || wantPerfCard('grade');

  /**
   * همهٔ شاخه‌های مستقل هم‌زمان — موج دوم دیگر پشت موج اول معطل نمی‌ماند.
   * عملکردی: کلاس‌بندی و نمره برای همان اعداد قبلی کارت‌ها لازم‌اند (بدون جدول قلمرو).
   * با performanceCard فقط کوئری‌های همان کارت اجرا می‌شود.
   */
  const [
    locationAggRes,
    permitAggRes,
    classificationRes,
    staffRes,
    gradeRes,
    sidaGradeExportRes,
    permitClassificationRes,
    workplacesRes,
    dailyRes,
    artTeacherMajorsRes,
    artTeacherTerritoryRes,
    locationNationRes,
    permitNationRes,
  ] = await Promise.allSettled([
    wantLocationAgg
      ? fetchHqLocationReportAggregates(
          {
            from: null,
            to: null,
            bucketTrunc: 'month',
            territoryOrgPrefix: dataPrefix,
            academicYear,
            locationScope,
            orgType,
            grade,
            periodType,
            studentGender,
            majorId,
          },
          { scope: locationScopeOpt },
        )
      : Promise.resolve(null),
    wantPermitAgg
      ? fetchHqInternshipReportAggregates(
          {
            from: null,
            to: null,
            bucketTrunc: 'month',
            territoryOrgPrefix: dataPrefix,
            academicYear,
            periodType,
            locationScope,
            studentGender,
            majorId,
          },
          { scope: permitScopeOpt },
        )
      : Promise.resolve(null),
    wantClassificationReport
      ? buildHqClassificationAnalyticsReport(classificationFilters, {
          depth: 'overview',
          territoryLevels: processTerritoryLevels,
        })
      : Promise.resolve(null),
    wantStaffReport
      ? buildHqStaffAssignmentAnalyticsReport(staffFilters, {
          depth: 'overview',
          skipEducationalComposition: isShell || isPerformance,
        })
      : Promise.resolve(null),
    wantGradeReport
      ? buildHqGradeCertificateAnalyticsReport(gradeFilters, {
          depth: 'overview',
          territoryLevels: processTerritoryLevels,
        })
      : Promise.resolve(null),
    wantSidaGrade
      ? fetchHqOverviewSidaGradeExportStats({
          territoryOrgPrefix: dataPrefix,
          academicYear,
          locationScope,
          periodType,
          grade,
          majorId,
        })
      : Promise.resolve(EMPTY_SIDA_GRADE_EXPORT),
    wantPermitClassification
      ? fetchHqOverviewPermitClassificationProgress(req, {
          territoryOrgPrefix: dataPrefix,
          academicYear,
          locationScope,
          periodType,
          studentGender,
          majorId,
        })
      : Promise.resolve(EMPTY_PERMIT_CLASSIFICATION_PROGRESS),
    wantKpiExtras
      ? countWorkplaces({ scope: workplacesScopeForPrefix(dataPrefix), status: 'active' })
      : Promise.resolve(0),
    wantKpiExtras
      ? summarizeDailyReports({ schoolOrgPathPrefix: dataPrefix || undefined, limitRecent: 1 })
      : Promise.resolve({ totalReports: 0 }),
    wantArtTeacherMajors
      ? fetchHqClassificationArtTeachersByMajor({ ...processFilters, majorId: '' })
      : Promise.resolve([] as Awaited<ReturnType<typeof fetchHqClassificationArtTeachersByMajor>>),
    wantArtTeacherTerritory
      ? fetchHqClassificationArtTeachersTerritoryBreakdown(processFilters)
      : Promise.resolve(emptyArtTeacherTerritory),
    wantMajorNation
      ? fetchHqLocationRegionSchoolBreakdown({
          from: null,
          to: null,
          territoryOrgPrefix: dataPrefix,
          academicYear,
          locationScope,
          orgType,
          grade,
          periodType,
          studentGender,
          majorId,
        })
      : Promise.resolve(emptyRegionSchool),
    wantMajorNation
      ? fetchHqInternshipRegionSchoolBreakdown({
          from: null,
          to: null,
          territoryOrgPrefix: dataPrefix,
          academicYear,
          periodType,
          locationScope,
          studentGender,
          majorId,
        })
      : Promise.resolve(emptyRegionSchool),
  ]);

  const locationAgg = locationAggRes.status === 'fulfilled' ? locationAggRes.value : null;
  const permitAgg = permitAggRes.status === 'fulfilled' ? permitAggRes.value : null;
  const classification = classificationRes.status === 'fulfilled' ? classificationRes.value : null;
  const staff = staffRes.status === 'fulfilled' ? staffRes.value : null;
  const gradeReport = gradeRes.status === 'fulfilled' ? gradeRes.value : null;
  const workplacesCount = workplacesRes.status === 'fulfilled' ? workplacesRes.value : 0;
  const dailyTotal =
    dailyRes.status === 'fulfilled' ? num(dailyRes.value.totalReports) : 0;
  const artTeacherMajorRows =
    artTeacherMajorsRes.status === 'fulfilled' ? artTeacherMajorsRes.value : [];
  const artTeacherTerritory =
    artTeacherTerritoryRes.status === 'fulfilled' ? artTeacherTerritoryRes.value : emptyArtTeacherTerritory;
  const locationNation =
    locationNationRes.status === 'fulfilled' ? locationNationRes.value : emptyRegionSchool;
  const permitNation =
    permitNationRes.status === 'fulfilled' ? permitNationRes.value : emptyRegionSchool;
  const sidaGradeExport =
    sidaGradeExportRes.status === 'fulfilled' ? sidaGradeExportRes.value : EMPTY_SIDA_GRADE_EXPORT;
  const permitClassification =
    permitClassificationRes.status === 'fulfilled'
      ? permitClassificationRes.value
      : EMPTY_PERMIT_CLASSIFICATION_PROGRESS;

  if (locationAggRes.status === 'rejected') notes.push('گزارش ثبت محل در دسترس نبود.');
  if (permitAggRes.status === 'rejected') notes.push('گزارش مجوز در دسترس نبود.');
  if (classificationRes.status === 'rejected') notes.push('گزارش کلاس‌بندی در دسترس نبود.');
  if (staffRes.status === 'rejected') notes.push('گزارش تخصیص عوامل در دسترس نبود.');
  if (gradeRes.status === 'rejected') notes.push('گزارش ثبت نمره در دسترس نبود.');
  if (workplacesRes.status === 'rejected') notes.push('شمارش محل‌های کارآموزی در دسترس نبود.');
  if (dailyRes.status === 'rejected') notes.push('آمار گزارشات روزانه در دسترس نبود.');
  if (artTeacherMajorsRes.status === 'rejected') notes.push('توزیع هنرآموز بر اساس رشته در دسترس نبود.');
  if (artTeacherTerritoryRes.status === 'rejected') notes.push('تفکیک قلمرویی هنرآموز در دسترس نبود.');
  if (locationNationRes.status === 'rejected') notes.push('تفکیک منطقه/مدرسه دانش‌آموز برای رشته در دسترس نبود.');
  if (permitNationRes.status === 'rejected') notes.push('تفکیک منطقه/مدرسه مجوز برای رشته در دسترس نبود.');
  if (sidaGradeExportRes.status === 'rejected') notes.push('وضعیت ارسال نمرات به سیدا در دسترس نبود.');
  if (permitClassificationRes.status === 'rejected') {
    notes.push('پیشرفت کلاس‌بندی نسبت به مجوز صادرشده در دسترس نبود.');
  }

  const locSummary = (locationAgg?.summary || {}) as Record<string, number>;
  const permitSummary = (permitAgg?.summary || {}) as Record<string, number>;

  const locationTotal = num(
    locSummary.cohort_total ?? locSummary.registrations_total ?? locSummary.n ?? locSummary.cohort_registrations,
  );
  const locationDone = num(locSummary.approved);
  const permitTotal = num(permitSummary.cohort_total ?? permitSummary.n ?? permitSummary.cohort_permit_requests);
  const permitDone = num(permitSummary.issued);

  const classStatsRaw = processStats(classification as never);
  /** جامع = تخصصی: کل کلاس‌های فعال (شامل پیش‌نویس)، نه فقط غیرپیش‌نویس */
  const classStats = {
    total: classStatsRaw.total,
    primary: classStatsRaw.primary,
    students: classStatsRaw.students,
  };
  const staffStats = processStats(staff as never);
  const gradeStats = processStats(gradeReport as never);

  const staffPersonnel = ((staff as { personnelComposition?: Record<string, number> } | null)
    ?.personnelComposition || {}) as Record<string, number>;
  const classOverview = ((classification as { overview?: Record<string, number> } | null)?.overview ||
    {}) as Record<string, number>;
  /**
   * با فیلترهای کلاس‌محور (رشته/جنسیت/محل/دوره) شمارش آموزشی از کلاس‌بندی خوانده می‌شود
   * تا با فیلتر هم‌خوان باشد؛ پروفایل اداری همان فیلترها را ندارد.
   */
  const classCentricFiltersActive = Boolean(majorId || studentGender || locationScope || periodType);
  const artTeachers = classCentricFiltersActive
    ? num(classOverview.artTeachers) || num(staffPersonnel.artTeachers)
    : num(staffPersonnel.artTeachers) || num(classOverview.artTeachers);
  const masterCraftsmen = classCentricFiltersActive
    ? num(classOverview.masterCraftsmen) || num(staffPersonnel.masterCraftsmen)
    : num(staffPersonnel.masterCraftsmen) || num(classOverview.masterCraftsmen);
  const educationalStaff = classCentricFiltersActive
    ? artTeachers + masterCraftsmen
    : num(staffPersonnel.totalEducationalPersonnel) || artTeachers + masterCraftsmen;
  const admins = num(staffPersonnel.totalAdministrativePersonnel);

  /**
   * پرسنل آموزشی — تعداد نفر ناظر اساین‌شده به کلاس.
   * انجام‌شده = ناظرهای متمایز؛ مانده = کلاس‌های بدون ناظر.
   */
  const classesMissingSupervisor =
    num(classOverview.missingSupervisor) || num(classOverview.classesWithoutMentor);
  const educationalStaffDone = artTeachers;
  const educationalStaffTotal = educationalStaffDone + Math.max(0, classesMissingSupervisor);

  /**
   * پرسنل اداری (گزارش عملکردی) — واحد = پروفایل (مدرسه × سال)، هم‌تراز گزارش تخصصی.
   * انجام‌شده = پروفایل‌های قفل/تأیید؛ کل = همهٔ پروفایل‌های فعال cohort.
   * شمارش نفر (admins) فقط در KPI جداگانهٔ «عوامل اداری دوره» می‌ماند.
   */
  const adminStaffDone = staffStats.primary;
  const adminStaffTotal = staffStats.total;

  /**
   * ثبت نمره/گواهینامه (مثل کلاس‌بندی):
   * - جامع + تخصصی = دیدگاه کلاس/پروفایل نمره (تأیید مدیر)
   * - عملکردی = دیدگاه دانش‌آموز روی پایهٔ سیدا (قبول/مردود)
   * فیلترهای کلاس‌محور (رشته/دوره/پایه/نوع مدرسه/محل) روی هر دو صورت و مخرج اعمال می‌شود.
   */
  const gradeOverview = ((gradeReport as { overview?: Record<string, number> } | null)?.overview ||
    {}) as Record<string, number>;
  const gradeStudentDone = num(gradeOverview.passStudents) + num(gradeOverview.failStudents);
  const gradeTotal =
    num(sidaGradeExport.baseStudents) ||
    classStats.students ||
    num(gradeOverview.totalStudents) ||
    gradeStats.students;
  const gradeDoneRaw = gradeStudentDone > 0 ? gradeStudentDone : gradeStats.primary;
  const gradeDone = gradeTotal > 0 ? Math.min(gradeDoneRaw, gradeTotal) : gradeDoneRaw;

  const students = locationTotal || classStats.students || permitTotal;

  const kpis: OverviewKpi[] = [
    { id: 'students', label: 'دانش‌آموزان دوره', value: students, format: 'number' },
    { id: 'classes', label: 'کلاس‌های ایجادشده', value: classStats.total, format: 'number' },
    { id: 'placed', label: 'دانش‌آموزان تعیین محل‌شده', value: locationDone, format: 'number' },
    { id: 'supervisors', label: 'مربی ناظر', value: artTeachers, format: 'number' },
    { id: 'educationalStaff', label: 'عوامل آموزشی', value: educationalStaff, format: 'number' },
    { id: 'admins', label: 'عوامل اداری دوره', value: admins, format: 'number' },
    { id: 'workplaces', label: 'محل کارآموزی', value: workplacesCount, format: 'number' },
    { id: 'reports', label: 'گزارشات ثبت‌شده', value: dailyTotal, format: 'number' },
  ];

  const processes: OverviewProcessRow[] = [
    makeProcess('location', 'ثبت محل کارورزی', locationDone, locationTotal, 'تعیین محل شده', 'تعیین محل نشده'),
    makeProcess('permit', 'صدور مجوز', permitDone, permitTotal, 'مجوز صادرشده', 'در انتظار / صادرنشده'),
    makeProcess(
      'classification',
      'کلاس‌بندی',
      classStats.primary,
      classStats.total,
      'کلاس تکمیل‌شده',
      'کلاس تکمیل‌نشده',
    ),
    makeProcess(
      'staff_assignment',
      'تخصیص عوامل',
      staffStats.primary,
      staffStats.total,
      'پروفایل قفل/تأیید',
      'پروفایل باز',
    ),
    makeProcess(
      'grade_certificate',
      'ثبت نمره (گردش‌کار کلاس)',
      gradeStats.primary,
      gradeStats.total,
      'پروفایل تأیید مدیر',
      'پروفایل بدون تأیید نهایی',
    ),
  ];

  /**
   * ثبت محل (گزارش عملکردی) — عدد کل همان پایهٔ انتخاب واحد سیدا (مثل ثبت نمرات).
   * انجام‌شده = تعیین محل‌شده در همان جامعه.
   */
  const studentsPerfTotal = gradeTotal > 0 ? gradeTotal : locationTotal;
  const studentsPerfDone =
    studentsPerfTotal > 0 ? Math.min(locationDone, studentsPerfTotal) : locationDone;

  /**
   * کلاس‌بندی (گزارش عملکردی) — پایه = مجوز صادرشده.
   * انجام‌شده = مجوزهایی که کلاس operational با classification_complete دارند.
   */
  const classPerfTotal =
    permitClassification.issuedTotal > 0 ? permitClassification.issuedTotal : permitDone;
  const classPerfDoneRaw =
    permitClassification.issuedTotal > 0
      ? permitClassification.classifiedFromIssued
      : classStats.primary;
  const classPerfDone =
    classPerfTotal > 0 ? Math.min(classPerfDoneRaw, classPerfTotal) : classPerfDoneRaw;

  if (wantClassificationReport && classificationRes.status === 'fulfilled' && classification) {
    notes.push(
      `در گزارش عملکردی، پیشرفت کلاس‌بندی بر اساس مجوز صادرشده است (هر مجوز حداکثر یک‌بار شمرده می‌شود، حتی اگر چند کلاس داشته باشد). تعداد کل کلاس‌ها در گزارش جامع و تخصصی متفاوت است: ${formatFaCount(classStats.total)} کلاس.`,
    );
  }
  if (wantGradeReport && gradeRes.status === 'fulfilled' && gradeReport) {
    notes.push(
      `ثبت نمره دو دیدگاه دارد: در گزارش جامع و تخصصی واحد = پروفایل کلاس (تأیید مدیر)؛ در گزارش عملکردی واحد = هنرجو روی پایهٔ انتخاب‌واحد سیدا (نمرهٔ قبول/مردود). تعداد پروفایل کلاس در جامع/تخصصی: ${formatFaCount(gradeStats.total)}؛ هنرجویان پایهٔ عملکردی: ${formatFaCount(gradeTotal)}.`,
    );
  }

  /**
   * گزارش عملکردی — ترتیب فرایند اصلی:
   * ثبت محل → مجوز → کلاس‌بندی → تخصیص عوامل (آموزشی سپس اداری) → ثبت نمره
   */
  const performanceProcessesAll: OverviewProcessRow[] = [
    makeProcess(
      'location',
      'ثبت محل',
      studentsPerfDone,
      studentsPerfTotal,
      'تعیین محل‌شده',
      'تعیین محل‌نشده',
    ),
    makeProcess('permit', 'مجوزها', permitDone, permitTotal, 'مجوز صادرشده', 'صادرنشده'),
    makeProcess(
      'classification',
      'کلاس‌بندی‌ها',
      classPerfDone,
      classPerfTotal,
      'مجوز با کلاس تکمیل‌شده',
      'مجوز بدون کلاس تکمیل‌شده',
    ),
    makeProcess(
      'staff_assignment',
      'پرسنل آموزشی',
      educationalStaffDone,
      educationalStaffTotal,
      'ناظر اساین‌شده',
      'بدون ناظر',
    ),
    makeProcess(
      'staff_assignment',
      'پرسنل اداری',
      adminStaffDone,
      adminStaffTotal,
      'پروفایل قفل/تأیید',
      'پروفایل باز',
    ),
    makeProcess(
      'grade_certificate',
      'ثبت نمرات (دانش‌آموز)',
      gradeDone,
      gradeTotal,
      'هنرجوی دارای نمره قبول/مردود',
      'هنرجوی بدون نمره قبول/مردود',
    ),
  ];
  const performanceProcesses = performanceCard
    ? performanceProcessesAll.filter((row) => row.label === PERFORMANCE_CARD_LABEL[performanceCard])
    : performanceProcessesAll;

  const performanceFunnel = buildPerformanceFunnel([
    {
      key: 'placed',
      label: 'تعیین محل‌شده',
      value: locationDone,
      unitLabel: 'دانش‌آموز/ثبت‌محل',
    },
    {
      key: 'permits_issued',
      label: 'مجوز صادرشده',
      value: permitDone,
      unitLabel: 'مجوز',
    },
    {
      key: 'classified',
      label: 'مجوز با کلاس تکمیل‌شده',
      value: classPerfDone,
      unitLabel: 'مجوز',
    },
    {
      key: 'grades_recorded',
      label: 'هنرجوی دارای نمره قبول/مردود',
      value: gradeDone,
      unitLabel: 'هنرجو (پایه انتخاب‌واحد سیدا)',
    },
  ]);

  /** گزارش عملکردی: فقط کارت‌ها — بدون جدول قلمرو / نام‌گذاری / KPI جامع */
  if (isPerformance) {
    return {
      generatedAt: new Date().toISOString(),
      kpis: [],
      processes: [],
      performanceProcesses,
      performanceFunnel,
      territories: [],
      detailTables: { province: [], region: [], school: [] },
      artTeacherDetailTables: { province: [], region: [], school: [] },
      composition: {
        gender: [],
        orgType: [],
        locationScope: [],
        periodType: [],
        majors: [],
        artTeacherMajors: [],
      },
      sidaGradeExport,
      scopeLevel: filters.regionPath
        ? 'region'
        : filters.provincePath
          ? 'province'
          : 'country',
      notes,
    };
  }

  const classByProv = new Map(
    (((classification as {
      byProvince?: Array<{ provincePath: string } & ClassificationCountRow>;
    } | null)?.byProvince || []) as Array<{ provincePath: string } & ClassificationCountRow>).map((r) => [
      r.provincePath,
      r,
    ]),
  );
  const gradeByProv = new Map(
    (((gradeReport as { byProvince?: Array<{ provincePath: string; primary: number }> } | null)?.byProvince ||
      []) as Array<{ provincePath: string; primary: number }>).map((r) => [r.provincePath, r]),
  );

  const locProvRows = locationAgg?.provinces || [];
  const permitProvRows = permitAgg?.provinces || [];
  /** shell/performance: بدون جدول استان — KPI از summary می‌آید */
  const skipProvinceTable = skipTerritoryTables;
  const provincePaths = new Set<string>(
    skipProvinceTable
      ? []
      : [
          ...locProvRows.map((r) => str(r.province_path)),
          ...permitProvRows.map((r) => str(r.province_path)),
          ...classByProv.keys(),
        ],
  );
  provincePaths.delete('');
  provincePaths.delete('نامشخص');

  const classByRegion = (((classification as {
    byRegion?: Array<{ regionPath?: string } & ClassificationCountRow>;
  } | null)?.byRegion || []) as Array<{ regionPath?: string } & ClassificationCountRow>);
  const gradeByRegion = (((gradeReport as { byRegion?: Array<{ regionPath?: string; primary: number }> } | null)
    ?.byRegion || []) as Array<{ regionPath?: string; primary: number }>);
  const classBySchoolRows = (((classification as {
    bySchool?: Array<{ schoolKey?: string } & ClassificationCountRow>;
  } | null)?.bySchool || []) as Array<{ schoolKey?: string } & ClassificationCountRow>);
  const gradeBySchoolRows = (((gradeReport as {
    bySchool?: Array<{ schoolKey?: string; primary: number }>;
  } | null)?.bySchool || []) as Array<{ schoolKey?: string; primary: number }>);

  const cleanPaths = (paths: string[]) => {
    const set = new Set(paths);
    set.delete('');
    set.delete('نامشخص');
    return set;
  };
  const majorRegionPaths = majorId
    ? cleanPaths([
        ...locationNation.regions.map((r) => str(r.region_path)),
        ...permitNation.regions.map((r) => str(r.region_path)),
        ...classByRegion.map((r) => str(r.regionPath)),
      ])
    : new Set<string>();
  const majorSchoolKeys = majorId
    ? cleanPaths([
        ...locationNation.schools.map((r) => str(r.school_key)),
        ...permitNation.schools.map((r) => str(r.school_key)),
        ...classBySchoolRows.map((r) => str(r.schoolKey)),
      ])
    : new Set<string>();
  const artTeacherPaths = [
    ...artTeacherTerritory.province,
    ...artTeacherTerritory.region,
    ...artTeacherTerritory.school,
  ].map((r) => r.path);

  // یک درخواست Base Entity برای همهٔ نام‌های قلمرو (استان + کاوش رشته + هنرآموز)
  const nameByPath = await fetchOrganNamesByPathsMap(req, [
    ...cleanPaths([...provincePaths, ...majorRegionPaths, ...majorSchoolKeys, ...artTeacherPaths]),
  ]);

  const locByProv = new Map(locProvRows.map((r) => [str(r.province_path), r]));
  const permitByProv = new Map(permitProvRows.map((r) => [str(r.province_path), r]));

  const provinceRows: OverviewTerritoryRow[] = [...provincePaths].map((path) => {
    const loc = locByProv.get(path);
    const prm = permitByProv.get(path);
    const cls = classByProv.get(path);
    const grd = gradeByProv.get(path);
    return {
      id: path,
      name: territoryDisplayTitle(nameByPath[path], '') || path,
      path,
      classes: classificationClassesTotal(cls),
      students: num(loc?.n),
      placed: num(loc?.approved),
      classified: num(cls?.primary),
      permitsIssued: num(prm?.issued),
      gradesRecorded: num(grd?.primary),
    };
  });

  let regionRows: OverviewTerritoryRow[] = [];
  let schoolRows: OverviewTerritoryRow[] = [];

  if (majorId) {
    // کاوش رشته: منطقه و مدرسه با آمار واقعی همان رشته (دانش‌آموز، مجوز، کلاس، نمره)
    const locR = new Map(locationNation.regions.map((r) => [str(r.region_path), r]));
    const prmR = new Map(permitNation.regions.map((r) => [str(r.region_path), r]));
    const clsR = new Map(classByRegion.map((r) => [str(r.regionPath), r]));
    const grdR = new Map(gradeByRegion.map((r) => [str(r.regionPath), r]));
    regionRows = [...majorRegionPaths].map((path) => ({
      id: path,
      name: territoryDisplayTitle(nameByPath[path], '') || path,
      path,
      parentPath: filters.provincePath || undefined,
      classes: classificationClassesTotal(clsR.get(path)),
      students: num(locR.get(path)?.n),
      placed: num(locR.get(path)?.approved),
      classified: num(clsR.get(path)?.primary),
      permitsIssued: num(prmR.get(path)?.issued),
      gradesRecorded: num(grdR.get(path)?.primary),
    }));
    const locS = new Map(locationNation.schools.map((r) => [str(r.school_key), r]));
    const prmS = new Map(permitNation.schools.map((r) => [str(r.school_key), r]));
    const clsS = new Map(classBySchoolRows.map((r) => [str(r.schoolKey), r]));
    const grdS = new Map(gradeBySchoolRows.map((r) => [str(r.schoolKey), r]));
    schoolRows = [...majorSchoolKeys].map((key) => {
      const cls = clsS.get(key);
      return {
        id: key,
        name: territoryDisplayTitle(nameByPath[key], '') || key,
        path: key,
        parentPath: filters.regionPath || filters.provincePath || undefined,
        classes: classificationClassesTotal(cls),
        students: num(locS.get(key)?.n),
        placed: num(locS.get(key)?.approved),
        classified: num(cls?.primary),
        permitsIssued: num(prmS.get(key)?.issued),
        gradesRecorded: num(grdS.get(key)?.primary),
      };
    });
  } else if (!skipTerritoryTables && filters.provincePath && !filters.regionPath) {
    const parent = filters.provincePath;
    const [locBreak, permitBreak] = await Promise.allSettled([
      fetchHqLocationTerritoryBreakdown({
        from: null,
        to: null,
        territoryOrgPrefix: dataPrefix,
        provinceOrgPath: parent,
        academicYear,
        locationScope,
        orgType,
        grade,
        periodType,
        studentGender,
        majorId,
        level: 'region',
        parentOrgPath: parent,
      }),
      fetchHqInternshipTerritoryBreakdown({
        from: null,
        to: null,
        territoryOrgPrefix: dataPrefix,
        academicYear,
        periodType,
        locationScope,
        studentGender,
        majorId,
        level: 'region',
        parentOrgPath: parent,
      }),
    ]);
    const locRegion = locBreak.status === 'fulfilled' ? locBreak.value : [];
    const permitRegion = permitBreak.status === 'fulfilled' ? permitBreak.value : [];
    const regionPaths = new Set<string>([
      ...locRegion.map((r) => str(r.region_path)),
      ...permitRegion.map((r) => str(r.region_path)),
      ...classByRegion.map((r) => str(r.regionPath)),
    ]);
    regionPaths.delete('');
    regionPaths.delete('نامشخص');
    const regionNames = await fetchOrganNamesByPathsMap(req, [...regionPaths]);
    const locR = new Map(locRegion.map((r) => [str(r.region_path), r]));
    const prmR = new Map(permitRegion.map((r) => [str(r.region_path), r]));
    const clsR = new Map(classByRegion.map((r) => [str(r.regionPath), r]));
    const grdR = new Map(gradeByRegion.map((r) => [str(r.regionPath), r]));
    regionRows = [...regionPaths].map((path) => ({
      id: path,
      name: territoryDisplayTitle(regionNames[path], '') || path,
      path,
      parentPath: parent,
      classes: classificationClassesTotal(clsR.get(path)),
      students: num(locR.get(path)?.n),
      placed: num(locR.get(path)?.approved),
      classified: num(clsR.get(path)?.primary),
      permitsIssued: num(prmR.get(path)?.issued),
      gradesRecorded: num(grdR.get(path)?.primary),
    }));
  } else if (!skipTerritoryTables && filters.regionPath) {
    const parent = filters.regionPath;
    const [locBreak, permitBreak, classBreak] = await Promise.allSettled([
      fetchHqLocationTerritoryBreakdown({
        from: null,
        to: null,
        territoryOrgPrefix: dataPrefix,
        provinceOrgPath: filters.provincePath || null,
        academicYear,
        locationScope,
        orgType,
        grade,
        periodType,
        studentGender,
        majorId,
        level: 'school',
        parentOrgPath: parent,
      }),
      fetchHqInternshipTerritoryBreakdown({
        from: null,
        to: null,
        territoryOrgPrefix: dataPrefix,
        academicYear,
        periodType,
        locationScope,
        studentGender,
        majorId,
        level: 'school',
        parentOrgPath: parent,
      }),
      fetchHqClassificationTerritoryBreakdown({
        ...processFilters,
        level: 'school',
        parentOrgPath: parent,
      }),
    ]);
    const locSchool = locBreak.status === 'fulfilled' ? locBreak.value : [];
    const permitSchool = permitBreak.status === 'fulfilled' ? permitBreak.value : [];
    const classSchool =
      classBreak.status === 'fulfilled'
        ? classBreak.value
        : classBySchoolRows.map((r) => ({
            schoolKey: r.schoolKey,
            total: r.total,
            primary: r.primary,
            secondary: r.secondary,
            tertiary: r.tertiary,
          }));
    const schoolKeys = new Set<string>([
      ...locSchool.map((r) => str(r.school_key)),
      ...permitSchool.map((r) => str(r.school_key)),
      ...classSchool.map((r) => str(r.schoolKey)),
      ...gradeBySchoolRows.map((r) => str(r.schoolKey)),
    ]);
    schoolKeys.delete('');
    schoolKeys.delete('نامشخص');
    const schoolNames = await fetchOrganNamesByPathsMap(req, [...schoolKeys]);
    const locS = new Map(locSchool.map((r) => [str(r.school_key), r]));
    const prmS = new Map(permitSchool.map((r) => [str(r.school_key), r]));
    const clsS = new Map(classSchool.map((r) => [str(r.schoolKey), r] as const));
    const grdS = new Map(gradeBySchoolRows.map((r) => [str(r.schoolKey), r]));
    schoolRows = [...schoolKeys].map((key) => {
      const cls = clsS.get(key);
      return {
        id: key,
        name: territoryDisplayTitle(schoolNames[key], '') || key,
        path: key,
        parentPath: parent,
        classes: classificationClassesTotal(cls),
        students: num(locS.get(key)?.n),
        placed: num(locS.get(key)?.approved),
        classified: num(cls?.primary),
        permitsIssued: num(prmS.get(key)?.issued),
        gradesRecorded: num(grdS.get(key)?.primary),
      };
    });
  }

  const scopeLevel: OverviewDashboardData['scopeLevel'] = filters.regionPath
    ? 'region'
    : filters.provincePath
      ? 'province'
      : 'country';

  let territories = provinceRows;
  if (scopeLevel === 'province') territories = regionRows;
  else if (scopeLevel === 'region') territories = schoolRows;

  const majorIds = [
    ...(locationAgg?.majors || []).map((r) => str(r.major_key)),
    ...artTeacherMajorRows.map((r) => str(r.major_key)),
  ].filter((id) => id && id !== 'UNKNOWN');
  const majorLabels = majorIds.length ? await getMajorLabelsByIds([...new Set(majorIds)]) : {};

  const mapMajorRows = (rows: Array<{ major_key?: string; n?: number }>) =>
    rows
      .map((r) => {
        const majorIdKey = str(r.major_key);
        return {
          key: majorIdKey,
          name: majorLabels[majorIdKey] || (/^\d+$/.test(majorIdKey) ? `رشته ${majorIdKey}` : majorIdKey),
          code: majorIdKey !== 'UNKNOWN' ? majorIdKey : '',
          value: num(r.n),
        };
      })
      .filter((m) => m.key && m.key !== 'UNKNOWN' && m.value > 0)
      .sort((a, b) => b.value - a.value);

  const composition: OverviewComposition = {
    gender: [
      { key: 'female', name: 'دختر', value: num(locSummary.gender_female) },
      { key: 'male', name: 'پسر', value: num(locSummary.gender_male) },
      { key: 'unknown', name: 'نامشخص', value: num(locSummary.gender_unknown) },
    ].filter((row) => row.key !== 'unknown' || row.value > 0),
    orgType: [
      { key: 'governmental', name: 'دولتی', value: num(locSummary.org_governmental) },
      { key: 'private', name: 'خصوصی', value: num(locSummary.org_private) },
    ],
    locationScope: [
      {
        key: 'inside_school',
        name: 'داخل',
        value: num(locSummary.loc_inside ?? permitSummary.loc_inside),
      },
      {
        key: 'outside_school',
        name: 'خارج',
        value: num(locSummary.loc_outside ?? permitSummary.loc_outside),
      },
    ],
    periodType: [
      {
        key: 'during_year',
        name: 'ضمن سال',
        value: num(locSummary.period_during_year ?? permitSummary.period_during_year),
      },
      {
        key: 'summer',
        name: 'تابستان',
        value: num(locSummary.period_summer ?? permitSummary.period_summer),
      },
    ],
    majors: mapMajorRows(locationAgg?.majors || []),
    artTeacherMajors: mapMajorRows(artTeacherMajorRows),
  };

  const mapArtTeacherTerritory = (
    rows: HqArtTeacherTerritoryRow[],
    parentPath?: string,
  ): OverviewMajorTerritoryRow[] =>
    rows
      .filter((r) => !parentPath || r.path !== parentPath)
      .map((r) => ({
        id: r.path,
        name: territoryDisplayTitle(nameByPath[r.path], '') || r.path,
        path: r.path,
        parentPath,
        value: num(r.n),
      }))
      .sort((a, b) => b.value - a.value);

  return {
    generatedAt: new Date().toISOString(),
    kpis,
    processes,
    performanceProcesses,
    performanceFunnel,
    territories,
    detailTables: {
      province: provinceRows,
      region: regionRows,
      school: schoolRows,
    },
    artTeacherDetailTables: {
      province: mapArtTeacherTerritory(artTeacherTerritory.province),
      region: mapArtTeacherTerritory(artTeacherTerritory.region, filters.provincePath || undefined),
      school: mapArtTeacherTerritory(
        artTeacherTerritory.school,
        filters.regionPath || filters.provincePath || undefined,
      ),
    },
    composition,
    sidaGradeExport,
    scopeLevel,
    notes,
  };
}
