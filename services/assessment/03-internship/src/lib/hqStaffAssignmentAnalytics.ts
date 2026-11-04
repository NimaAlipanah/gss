/**
 * گزارش تحلیلی ستاد — تخصیص نیروی اداری (course_staff_assignment_profiles).
 */
import { query } from '../db/index.js';
import { sqlCanonicalSchoolAdminStaffCourse } from './courseStaffHourCap.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import {
  buildTerritoryOrgPrefixSql,
  buildUpdatedAtWindowSql,
  parseAnalyticsBucketTrunc,
} from './hqProcessAnalyticsQuery.js';
import {
  aggregateDistributions,
  buildProvinceMapFromTerritoryRows,
  buildTimeSeriesFromSql,
  TERRITORY_AGG_SELECT,
  territoryRowFromSql,
  type HqProcessTerritoryRow,
  type HqProcessTimeBucketRow,
} from './hqProcessAnalyticsRichShared.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const NEAR_CAP_RATIO = 0.9;

const SQL_STAFF_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(p.school_org_path), ''), 'نامشخص')`;
const SQL_STAFF_PROVINCE_PATH = `COALESCE(
  (regexp_match(${SQL_STAFF_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;
const SQL_STAFF_REGION_PATH = `COALESCE(
  (regexp_match(${SQL_STAFF_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){2})'))[1],
  (regexp_match(${SQL_STAFF_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;
const SQL_STAFF_ACADEMIC_YEAR_KEY = `COALESCE(NULLIF(BTRIM(p.academic_year), ''), 'نامشخص')`;

const STAFF_COHORT_COLUMN = `
  p.id,
  p.course_permission_id,
  p.school_org_path,
  p.school,
  p.province,
  p.region,
  p.academic_year,
  p.workflow_status,
  p.hour_cap_total,
  p.hour_cap_allocated,
  p.hrm_status,
  p.region_status,
  p.updated_at,
  ${SQL_STAFF_PROVINCE_PATH} AS province_path,
  ${SQL_STAFF_REGION_PATH} AS region_path,
  ${SQL_STAFF_SCHOOL_KEY} AS school_key,
  ${SQL_STAFF_ACADEMIC_YEAR_KEY} AS academic_year_key,
  NULLIF(BTRIM(p.workflow_status), '') AS status_bucket,
  (NULLIF(BTRIM(p.workflow_status), '') IN ('region_approved', 'hrm_approved_locked', 'submitted_to_hrm')) AS is_primary,
  (NULLIF(BTRIM(p.workflow_status), '') = 'region_returned') AS is_tertiary,
  (NULLIF(BTRIM(p.workflow_status), '') = 'submitted_to_region') AS is_quaternary,
  (
    NULLIF(BTRIM(p.workflow_status), '') IS NOT NULL
    AND NULLIF(BTRIM(p.workflow_status), '') NOT IN (
      'region_approved', 'hrm_approved_locked', 'submitted_to_hrm',
      'region_returned', 'submitted_to_region', 'superseded'
    )
  ) AS is_secondary,
  'OTHER'::text AS grade_bucket,
  'UNKNOWN'::text AS location_bucket,
  'UNKNOWN'::text AS period_bucket,
  'UNKNOWN'::text AS major_key
`;

export type HqStaffAssignmentAnalyticsFilters = {
  territoryOrgPrefix?: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  academicYear: string;
  workflowStatus: string;
  from?: string | null;
  to?: string | null;
  bucket?: string | null;
};

export type HqStaffAssignmentAnalyticsBuildOptions = {
  depth?: 'full' | 'overview';
  /**
   * فقط برای گزارش عملکردی: شمارش آموزشی از کلاس‌بندی می‌آید.
   * برای گزارش جامع باید false بماند تا KPI عوامل آموزشی مثل قبل باشد.
   */
  skipEducationalComposition?: boolean;
};

export type HqStaffAssignmentTerritoryBreakdownLevel = 'region' | 'school';

export type HqStaffAssignmentTerritoryBreakdownParams = HqStaffAssignmentAnalyticsFilters & {
  level: HqStaffAssignmentTerritoryBreakdownLevel;
  parentOrgPath: string;
};

function buildProfileWhere(filters: HqStaffAssignmentAnalyticsFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    sqlCanonicalSchoolAdminStaffCourse('p'),
    `(p.workflow_status IS DISTINCT FROM 'superseded')`,
  ];

  const territory = buildTerritoryOrgPrefixSql('p.school_org_path', filters.territoryOrgPrefix, p);
  if (territory.sql) {
    clauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }

  if (filters.provincePath) {
    clauses.push(`(p.province ILIKE $${p} || '%' OR p.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(p.region ILIKE $${p} || '%' OR p.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(
      `(p.school ILIKE '%' || $${p} || '%' OR p.school_org_path ILIKE '%' || $${p} || '%' OR p.school_local_id ILIKE '%' || $${p} || '%' OR p.main_unit_local_id ILIKE '%' || $${p} || '%' OR p.course_permission_id ILIKE '%' || $${p} || '%')`,
    );
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`NULLIF(BTRIM(p.academic_year), '') = $${p}`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.workflowStatus) {
    clauses.push(`NULLIF(BTRIM(p.workflow_status), '') = $${p}`);
    params.push(filters.workflowStatus);
    p += 1;
  }

  const window = buildUpdatedAtWindowSql('p', filters.from ?? null, filters.to ?? null, p);
  if (window.sql) {
    clauses.push(window.sql.replace(/^\s*AND\s*/, ''));
    params.push(...window.params);
    p = window.nextParam;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

function buildClassWhere(filters: HqStaffAssignmentAnalyticsFilters, alias = 'oc', startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [`${alias}.status <> 'archived'`];

  const territory = buildTerritoryOrgPrefixSql(
    `${alias}.school_org_path`,
    filters.territoryOrgPrefix,
    p,
  );
  if (territory.sql) {
    clauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }

  if (filters.provincePath) {
    clauses.push(`(${alias}.province ILIKE $${p} || '%' OR ${alias}.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(${alias}.region ILIKE $${p} || '%' OR ${alias}.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(
      `(${alias}.school ILIKE '%' || $${p} || '%' OR ${alias}.school_org_path ILIKE '%' || $${p} || '%' OR ${alias}.school_local_id ILIKE '%' || $${p} || '%')`,
    );
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`NULLIF(BTRIM(${alias}.academic_year), '') = $${p}`);
    params.push(filters.academicYear);
    p += 1;
  }

  const window = buildUpdatedAtWindowSql(alias, filters.from ?? null, filters.to ?? null, p);
  if (window.sql) {
    clauses.push(window.sql.replace(/^\s*AND\s*/, ''));
    params.push(...window.params);
    p = window.nextParam;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

function cohortBaseSql(where: string): string {
  return `
    SELECT ${STAFF_COHORT_COLUMN}
    FROM internship.course_staff_assignment_profiles p
    ${where}
  `;
}

async function queryStaffOverviewAggregates(
  where: string,
  params: unknown[],
  options: { lite?: boolean; skipEducationalComposition?: boolean } = {},
): Promise<{
  profiles: number;
  adminLines: number;
  submittedToRegion: number;
  regionReturned: number;
  locked: number;
  statusFunnel: Record<string, number>;
  hourCap: {
    avgAllocatedRatio: number;
    avgAllocatedHours: number;
    avgTotalCapHours: number;
    nearCap: number;
  };
  personnelComposition: {
    totalEducationalPersonnel: number;
    artTeachers: number;
    masterCraftsmen: number;
    totalAdministrativePersonnel: number;
    managers: { personnelCount: number; allocatedHours: number };
    deputies: { personnelCount: number; allocatedHours: number };
    otherAdministrative: { personnelCount: number; allocatedHours: number };
    administrativePositions: Array<{
      position: string;
      personnelCount: number;
      allocatedHours: number;
    }>;
  };
}> {
  const lite = options.lite === true;
  const skipEducationalComposition = options.skipEducationalComposition === true;

  function classifyAdminBucket(position: string): 'manager' | 'deputy' | 'other' {
    const raw = str(position);
    const upper = raw.toUpperCase();
    if (
      upper === 'MANAGER' ||
      upper.startsWith('MANAGER_') ||
      (/مدیر/.test(raw) && !/معاون|سرپرست/.test(raw))
    ) {
      return 'manager';
    }
    if (upper.startsWith('DEPUTY') || /معاون/.test(raw)) return 'deputy';
    return 'other';
  }

  const overviewP = query<{
    profiles: number;
    submitted_to_region: number;
    region_returned: number;
    locked: number;
  }>(
    `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT
        COUNT(*)::int AS profiles,
        COUNT(*) FILTER (WHERE status_bucket = 'submitted_to_region')::int AS submitted_to_region,
        COUNT(*) FILTER (WHERE status_bucket = 'region_returned')::int AS region_returned,
        COUNT(*) FILTER (WHERE status_bucket IN ('region_approved', 'hrm_approved_locked', 'submitted_to_hrm'))::int AS locked
      FROM cohort
      `,
    params,
  );

  /** lite: فقط شمارش اداری ساده — آموزشی از گزارش کلاس‌بندی می‌آید */
  const compositionLiteP = query<{
    total_educational: number;
    art_teachers: number;
    master_craftsmen: number;
    total_administrative: number;
    admin_lines: number;
    administrative_positions: Array<{
      position?: string;
      personnelCount?: number;
      allocatedHours?: number | string;
    }>;
  }>(
    `
      WITH profile_cohort AS MATERIALIZED (${cohortBaseSql(where)}),
      active_assignments AS MATERIALIZED (
        SELECT
          COALESCE(NULLIF(BTRIM(a.personnel_position), ''), 'ADMINISTRATIVE') AS position,
          a.personnel_id,
          a.allocated_hours
        FROM profile_cohort p
        INNER JOIN internship.course_admin_staff_assignments a
          ON a.profile_id = p.id
        WHERE a.status = 'active'
          AND COALESCE(a.allocated_hours, 0) > 0
      )
      SELECT
        0::int AS total_educational,
        0::int AS art_teachers,
        0::int AS master_craftsmen,
        COUNT(DISTINCT personnel_id)::int AS total_administrative,
        COUNT(*)::int AS admin_lines,
        '[]'::jsonb AS administrative_positions
      FROM active_assignments
      `,
    params,
  );

  const compositionFullP = query<{
    total_educational: number;
    art_teachers: number;
    master_craftsmen: number;
    total_administrative: number;
    admin_lines: number;
    administrative_positions: Array<{
      position?: string;
      personnelCount?: number;
      allocatedHours?: number | string;
    }>;
  }>(
    `
      WITH profile_cohort AS MATERIALIZED (${cohortBaseSql(where)}),
      educational_people AS (
        SELECT NULLIF(BTRIM(oc.supervisor_id), '') AS personnel_id, 'art_teacher'::text AS role
        FROM profile_cohort p
        INNER JOIN internship.operational_classes oc
          ON oc.school_org_path = p.school_org_path
         AND (
           NULLIF(BTRIM(p.academic_year), '') IS NULL
           OR NULLIF(BTRIM(oc.academic_year), '') IS NULL
           OR NULLIF(BTRIM(oc.academic_year), '') = NULLIF(BTRIM(p.academic_year), '')
         )
        WHERE oc.status NOT IN ('archived', 'deleted')
          AND NULLIF(BTRIM(oc.supervisor_id), '') IS NOT NULL
        UNION ALL
        SELECT NULLIF(BTRIM(oc.workshop_expert_id), '') AS personnel_id, 'master_craftsman'::text AS role
        FROM profile_cohort p
        INNER JOIN internship.operational_classes oc
          ON oc.school_org_path = p.school_org_path
         AND (
           NULLIF(BTRIM(p.academic_year), '') IS NULL
           OR NULLIF(BTRIM(oc.academic_year), '') IS NULL
           OR NULLIF(BTRIM(oc.academic_year), '') = NULLIF(BTRIM(p.academic_year), '')
         )
        WHERE oc.status NOT IN ('archived', 'deleted')
          AND NULLIF(BTRIM(oc.workshop_expert_id), '') IS NOT NULL
      ),
      educational_stats AS (
        SELECT
          COUNT(DISTINCT personnel_id)::int AS total_educational,
          COUNT(DISTINCT personnel_id) FILTER (WHERE role = 'art_teacher')::int AS art_teachers,
          COUNT(DISTINCT personnel_id) FILTER (WHERE role = 'master_craftsman')::int AS master_craftsmen
        FROM educational_people
      ),
      active_assignments AS MATERIALIZED (
        SELECT
          COALESCE(NULLIF(BTRIM(a.personnel_position), ''), 'ADMINISTRATIVE') AS position,
          a.personnel_id,
          a.allocated_hours
        FROM profile_cohort p
        INNER JOIN internship.course_admin_staff_assignments a
          ON a.profile_id = p.id
        WHERE a.status = 'active'
          AND COALESCE(a.allocated_hours, 0) > 0
      ),
      admin_stats AS (
        SELECT
          COUNT(*)::int AS admin_lines,
          COUNT(DISTINCT personnel_id)::int AS total_administrative
        FROM active_assignments
      ),
      position_totals AS (
        SELECT
          position,
          COUNT(DISTINCT personnel_id)::int AS personnel_count,
          COALESCE(SUM(allocated_hours), 0)::numeric AS allocated_hours
        FROM active_assignments
        GROUP BY position
      )
      SELECT
        es.total_educational,
        es.art_teachers,
        es.master_craftsmen,
        ads.total_administrative,
        ads.admin_lines,
        COALESCE(
          JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'position', pt.position,
              'personnelCount', pt.personnel_count,
              'allocatedHours', pt.allocated_hours
            )
            ORDER BY pt.personnel_count DESC, pt.allocated_hours DESC, pt.position
          ) FILTER (WHERE pt.position IS NOT NULL),
          '[]'::jsonb
        ) AS administrative_positions
      FROM educational_stats es
      CROSS JOIN admin_stats ads
      LEFT JOIN position_totals pt ON TRUE
      GROUP BY
        es.total_educational,
        es.art_teachers,
        es.master_craftsmen,
        ads.total_administrative,
        ads.admin_lines
      `,
    params,
  );

  const compositionP = skipEducationalComposition ? compositionLiteP : compositionFullP;

  const [overviewR, statusR, hourCapR, compositionR] = lite
    ? await Promise.all([
        overviewP,
        Promise.resolve({ rows: [] as Array<{ status_bucket: string; n: number }> }),
        Promise.resolve({
          rows: [
            {
              avg_ratio: null as number | null,
              avg_allocated: null as number | null,
              avg_cap: null as number | null,
              near_cap: 0,
            },
          ],
        }),
        compositionP,
      ])
    : await Promise.all([
        overviewP,
        query<{ status_bucket: string; n: number }>(
          `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT status_bucket, COUNT(*)::int AS n
      FROM cohort
      WHERE status_bucket IS NOT NULL
      GROUP BY status_bucket
      `,
          params,
        ),
        query<{
          avg_ratio: number | null;
          avg_allocated: number | null;
          avg_cap: number | null;
          near_cap: number;
        }>(
          `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT
        AVG(CASE WHEN hour_cap_total > 0 THEN hour_cap_allocated::float / hour_cap_total ELSE NULL END) AS avg_ratio,
        AVG(hour_cap_allocated) AS avg_allocated,
        AVG(hour_cap_total) AS avg_cap,
        COUNT(*) FILTER (
          WHERE hour_cap_total > 0 AND (hour_cap_allocated::float / hour_cap_total) >= ${NEAR_CAP_RATIO}
        )::int AS near_cap
      FROM cohort
      `,
          params,
        ),
        compositionP,
      ]);

  const statusFunnel: Record<string, number> = {};
  for (const row of statusR.rows) {
    statusFunnel[str(row.status_bucket)] = row.n;
  }

  const hc = hourCapR.rows[0];
  const ov = overviewR.rows[0];
  const composition = compositionR.rows[0];
  const administrativePositions = (composition?.administrative_positions ?? []).map((row) => ({
    position: str(row.position) || 'ADMINISTRATIVE',
    personnelCount: Number(row.personnelCount) || 0,
    allocatedHours: num(row.allocatedHours),
  }));
  const managers = { personnelCount: 0, allocatedHours: 0 };
  const deputies = { personnelCount: 0, allocatedHours: 0 };
  const otherAdministrative = { personnelCount: 0, allocatedHours: 0 };
  for (const row of administrativePositions) {
    const bucket = classifyAdminBucket(row.position);
    if (bucket === 'manager') {
      managers.personnelCount += row.personnelCount;
      managers.allocatedHours += row.allocatedHours;
    } else if (bucket === 'deputy') {
      deputies.personnelCount += row.personnelCount;
      deputies.allocatedHours += row.allocatedHours;
    } else {
      otherAdministrative.personnelCount += row.personnelCount;
      otherAdministrative.allocatedHours += row.allocatedHours;
    }
  }
  return {
    profiles: ov?.profiles ?? 0,
    adminLines: composition?.admin_lines ?? 0,
    submittedToRegion: ov?.submitted_to_region ?? 0,
    regionReturned: ov?.region_returned ?? 0,
    locked: ov?.locked ?? 0,
    statusFunnel,
    hourCap: {
      avgAllocatedRatio: hc?.avg_ratio != null ? Math.round(Number(hc.avg_ratio) * 1000) / 1000 : 0,
      avgAllocatedHours: hc?.avg_allocated != null ? Number(hc.avg_allocated) : 0,
      avgTotalCapHours: hc?.avg_cap != null ? Number(hc.avg_cap) : 0,
      nearCap: hc?.near_cap ?? 0,
    },
    personnelComposition: {
      totalEducationalPersonnel: composition?.total_educational ?? 0,
      artTeachers: composition?.art_teachers ?? 0,
      masterCraftsmen: composition?.master_craftsmen ?? 0,
      totalAdministrativePersonnel: composition?.total_administrative ?? 0,
      managers,
      deputies,
      otherAdministrative,
      administrativePositions,
    },
  };
}

async function queryStaffTerritoryRows(
  filters: HqStaffAssignmentAnalyticsFilters,
  input: { groupField: 'province_path' | 'region_path' | 'school_key'; limit: number; parentPath?: string },
): Promise<HqProcessTerritoryRow[]> {
  const { where, params } = buildProfileWhere(filters);
  const groupExpr =
    input.groupField === 'province_path'
      ? 'province_path'
      : input.groupField === 'region_path'
        ? 'region_path'
        : 'school_key';

  let filterSql = '';
  const bindParams = [...params];
  const parentPath = str(input.parentPath);
  if (parentPath) {
    filterSql = ` AND ${groupExpr} LIKE ($${bindParams.length + 1}::text || '%') AND ${groupExpr} <> $${bindParams.length + 1}::text`;
    bindParams.push(parentPath);
  }
  if (input.groupField !== 'province_path') {
    filterSql += ` AND ${groupExpr} IS NOT NULL AND ${groupExpr} <> 'نامشخص'`;
  }

  const result = await query<Record<string, unknown>>(
    `
    WITH cohort AS MATERIALIZED (
      ${cohortBaseSql(where)}
    )
    SELECT
      ${input.groupField === 'province_path' ? 'province_path' : input.groupField === 'region_path' ? 'region_path, MAX(province_path) AS province_path' : 'school_key, MAX(province_path) AS province_path, MAX(region_path) AS region_path'},
      ${TERRITORY_AGG_SELECT}
    FROM cohort
    WHERE 1=1${filterSql}
    GROUP BY ${groupExpr}
    ORDER BY total DESC
    LIMIT ${Math.max(1, input.limit)}
    `,
    bindParams,
  );

  return result.rows.map((r) => territoryRowFromSql(r));
}

export async function fetchHqStaffAssignmentTerritoryBreakdown(
  input: HqStaffAssignmentTerritoryBreakdownParams,
): Promise<HqProcessTerritoryRow[]> {
  const parentPath = str(input.parentOrgPath);
  if (!parentPath) return [];
  const groupField = input.level === 'region' ? 'region_path' : 'school_key';
  return queryStaffTerritoryRows(input, { groupField, limit: input.level === 'region' ? 200 : 500, parentPath });
}

export async function fetchHqStaffAssignmentTimeSeriesBuckets(
  filters: HqStaffAssignmentAnalyticsFilters & { bucketTrunc: 'day' | 'week' | 'month'; provincePath?: string },
): Promise<HqProcessTimeBucketRow[]> {
  const { where, params } = buildProfileWhere(filters);
  let sql = `SELECT updated_at FROM (${cohortBaseSql(where)}) t`;
  if (filters.provincePath) {
    sql = `
      SELECT updated_at
      FROM (${cohortBaseSql(where)}) t
      WHERE province_path = $${params.length + 1}
    `;
    params.push(filters.provincePath);
  }

  return buildTimeSeriesFromSql({
    sql,
    params,
    bucketTrunc: filters.bucketTrunc,
    from: filters.from ?? null,
    to: filters.to ?? null,
  });
}

const STAFF_META_NOTES_FA = [
  'هر پروفایل = یک مدرسه در یک سال تحصیلی برای تخصیص نیروی اداری.',
  'فیلترهای معنادار این گزارش: قلمرو سازمانی، سال تحصیلی، وضعیت گردش‌کار و بازهٔ زمانی (بر اساس updated_at پروفایل).',
  'رشته، نوع مدرسه (جنسیت)، محل اجرا و نوع دوره روی این گزارش اعمال نمی‌شوند — این ابعاد روی کلاس/دوره تعریف می‌شوند نه پروفایل تخصیص اداری.',
  'هنرآموز و استادکار فقط برای مدارس دارای پروفایل تخصیص اداری شمرده می‌شوند و با شاخص هم‌نام صفحهٔ کلاس‌بندی یکی نیستند.',
  'شاخص‌های کلیدی از کل جمعیت فیلترشده محاسبه می‌شود.',
  'آمار نیروهای اداری از تخصیص‌های فعال محلی خوانده می‌شود و در زمان گزارش به Base Entity فراخوانی نمی‌زند.',
] as const;

const STAFF_FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'regionKartabl', titleFa: 'کارتابل منطقه' },
  { id: 'hourCapUtilization', titleFa: 'بهره‌برداری از سقف ساعت' },
  { id: 'supervisorBlockers', titleFa: 'موانع مربی / آمادگی کلاس' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
];

function staffWindowAndFilters(filters: HqStaffAssignmentAnalyticsFilters, bucketTrunc: 'day' | 'week' | 'month') {
  return {
    window: {
      from: filters.from ?? null,
      to: filters.to ?? null,
      bucket: bucketTrunc,
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
    },
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
    },
  };
}

async function queryStaffBlockersAndReadyNoAlloc(filters: HqStaffAssignmentAnalyticsFilters): Promise<{
  readyNoAlloc: number;
  supervisorBlockerRows: Array<{
    school_org_path: string;
    school: string;
    province: string;
    region: string;
    blocked_classes: number;
  }>;
}> {
  const classWhere = buildClassWhere(filters);
  const [readyNoAllocR, supervisorBlockersR] = await Promise.all([
    query<{ c: number }>(
      `
    SELECT COUNT(*)::int AS c
    FROM (
      SELECT DISTINCT oc.school_org_path
      FROM internship.operational_classes oc
      ${classWhere.where}
        AND oc.classification_complete = true
        AND oc.class_staff_status IN ('supervisor_assigned', 'complete')
        AND NOT EXISTS (
          SELECT 1
          FROM internship.course_staff_assignment_profiles p
          WHERE p.school_org_path = oc.school_org_path
            AND ${sqlCanonicalSchoolAdminStaffCourse('p')}
            AND (
              NULLIF(BTRIM(p.academic_year), '') IS NULL
              OR NULLIF(BTRIM(oc.academic_year), '') IS NULL
              OR NULLIF(BTRIM(p.academic_year), '') = NULLIF(BTRIM(oc.academic_year), '')
            )
            AND (
              COALESCE(p.hour_cap_allocated, 0) > 0
              OR EXISTS (
                SELECT 1 FROM internship.course_admin_staff_assignments a
                WHERE a.course_permission_id = p.course_permission_id
                  AND a.school_org_path = p.school_org_path
                  AND a.status = 'active'
                  AND COALESCE(a.allocated_hours, 0) > 0
              )
            )
        )
    ) t
    `,
      classWhere.params,
    ),
    query<{
      school_org_path: string;
      school: string;
      province: string;
      region: string;
      blocked_classes: number;
    }>(
      `
    SELECT
      oc.school_org_path,
      MAX(oc.school) AS school,
      MAX(oc.province) AS province,
      MAX(oc.region) AS region,
      COUNT(*)::int AS blocked_classes
    FROM internship.operational_classes oc
    ${classWhere.where}
      AND oc.classification_complete = true
      AND COALESCE(NULLIF(BTRIM(oc.class_staff_status), ''), 'pending')
          NOT IN ('supervisor_assigned', 'complete')
    GROUP BY oc.school_org_path
    ORDER BY blocked_classes DESC, school
    LIMIT 200
    `,
      classWhere.params,
    ),
  ]);
  return {
    readyNoAlloc: readyNoAllocR.rows[0]?.c ?? 0,
    supervisorBlockerRows: supervisorBlockersR.rows,
  };
}

function mapStaffSummaryCore(
  aggregates: Awaited<ReturnType<typeof queryStaffOverviewAggregates>>,
  readyNoAlloc: number,
  supervisorBlockerRows: Awaited<ReturnType<typeof queryStaffBlockersAndReadyNoAlloc>>['supervisorBlockerRows'],
) {
  const { statusFunnel, hourCap, personnelComposition, ...totalsCore } = aggregates;
  const pendingRegion = totalsCore.submittedToRegion;
  const returnedRegion = totalsCore.regionReturned;
  const returnDenom = pendingRegion + returnedRegion + totalsCore.locked;
  const returnRate = returnDenom > 0 ? returnedRegion / returnDenom : 0;
  const totals = {
    profiles: totalsCore.profiles,
    adminLines: totalsCore.adminLines,
    submittedToRegion: pendingRegion,
    regionReturned: returnedRegion,
    hrmQueuedOrSent: (statusFunnel.submitted_to_hrm || 0) + (statusFunnel.hrm_approved_locked || 0),
    locked: totalsCore.locked,
  };
  return {
    totals,
    summary: totals,
    personnelComposition,
    statusFunnel,
    regionKartabl: {
      pending: pendingRegion,
      returned: returnedRegion,
      returnRate: Math.round(returnRate * 1000) / 1000,
      approved: totalsCore.locked,
    },
    hourCapUtilization: {
      avgAllocatedRatio: hourCap.avgAllocatedRatio,
      avgAllocatedHours: hourCap.avgAllocatedHours,
      avgTotalCapHours: hourCap.avgTotalCapHours,
      nearCap: hourCap.nearCap,
      nearCapRatioThreshold: NEAR_CAP_RATIO,
      schoolsWithReadyClassesButNoAllocation: readyNoAlloc,
    },
    hrm: { draft: 0, queued: 0, success: 0, fail: 0 },
    supervisorBlockers: {
      schoolCount: supervisorBlockerRows.length,
      samples: supervisorBlockerRows.slice(0, 50).map((r) => ({
        schoolOrgPath: r.school_org_path,
        school: r.school,
        province: r.province,
        region: r.region,
        blockedClasses: r.blocked_classes,
      })),
    },
  };
}

/** KPI / قیف / کارتابل / سقف ساعت / موانع / ترکیب نیرو */
export async function fetchHqStaffAssignmentSummaryAggregate(
  filters: HqStaffAssignmentAnalyticsFilters,
  options: { skipEducationalComposition?: boolean } = {},
) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildProfileWhere(filters);
  const [aggregates, blockers] = await Promise.all([
    queryStaffOverviewAggregates(where, params, {
      lite: false,
      skipEducationalComposition: options.skipEducationalComposition === true,
    }),
    queryStaffBlockersAndReadyNoAlloc(filters),
  ]);
  const mapped = mapStaffSummaryCore(aggregates, blockers.readyNoAlloc, blockers.supervisorBlockerRows);
  const { window, filters: filterSnapshot } = staffWindowAndFilters(filters, bucketTrunc);
  return {
    flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PUBLISHED_FLOW_LABELS[STAFF_ASSIGNMENT_FLOW_KEY] || 'تخصیص نیروی اداری',
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    ...mapped,
    meta: { notesFa: [...STAFF_META_NOTES_FA], dateField: 'updated_at' as const },
    sections: STAFF_FLOW_SECTIONS,
  };
}

export async function fetchHqStaffAssignmentDistributionsAggregate(filters: HqStaffAssignmentAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildProfileWhere(filters);
  const distributions = await aggregateDistributions({
    sql: cohortBaseSql(where),
    params,
    specs: [
      { dimension: 'status', keyExpr: 'status_bucket', labelExpr: 'status_bucket' },
      { dimension: 'academicYear', keyExpr: 'academic_year_key', labelExpr: 'academic_year_key' },
    ],
  });
  const { window } = staffWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    distributions,
  };
}

export async function fetchHqStaffAssignmentProvincesAggregate(filters: HqStaffAssignmentAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const byProvince = await queryStaffTerritoryRows(filters, { groupField: 'province_path', limit: 64 });
  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);
  const { window } = staffWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    byProvince,
    byRegion: [] as HqProcessTerritoryRow[],
    bySchool: [] as HqProcessTerritoryRow[],
    provinceMap,
  };
}

/** همهٔ مناطق و مدارس برای خروجی اکسل — بدون eager در صفحه */
export async function fetchHqStaffAssignmentNationwideTerritoryExport(
  filters: HqStaffAssignmentAnalyticsFilters,
): Promise<{ byRegion: HqProcessTerritoryRow[]; bySchool: HqProcessTerritoryRow[] }> {
  const [byRegion, bySchool] = await Promise.all([
    queryStaffTerritoryRows(filters, { groupField: 'region_path', limit: 5000 }),
    queryStaffTerritoryRows(filters, { groupField: 'school_key', limit: 20000 }),
  ]);
  return { byRegion, bySchool };
}

export async function buildHqStaffAssignmentAnalyticsReport(
  filters: HqStaffAssignmentAnalyticsFilters,
  options: HqStaffAssignmentAnalyticsBuildOptions = {},
) {
  const depth = options.depth === 'overview' ? 'overview' : 'full';
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildProfileWhere(filters);

  /** full صفحهٔ تخصصی: فقط استان؛ region/school با drill یا nationwide-export */
  const [byProvince, distributions, timeBuckets, aggregates, blockers] = await Promise.all([
    depth === 'full'
      ? queryStaffTerritoryRows(filters, { groupField: 'province_path', limit: 64 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryStaffTerritoryRows>>),
    depth === 'full'
      ? aggregateDistributions({
          sql: cohortBaseSql(where),
          params,
          specs: [
            { dimension: 'status', keyExpr: 'status_bucket', labelExpr: 'status_bucket' },
            { dimension: 'academicYear', keyExpr: 'academic_year_key', labelExpr: 'academic_year_key' },
          ],
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof aggregateDistributions>>),
    depth === 'full'
      ? buildTimeSeriesFromSql({
          sql: `SELECT updated_at FROM (${cohortBaseSql(where)}) t`,
          params,
          bucketTrunc,
          from: filters.from ?? null,
          to: filters.to ?? null,
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof buildTimeSeriesFromSql>>),
    queryStaffOverviewAggregates(where, params, {
      lite: depth === 'overview',
      skipEducationalComposition: options.skipEducationalComposition === true,
    }),
    depth === 'full'
      ? queryStaffBlockersAndReadyNoAlloc(filters)
      : Promise.resolve({
          readyNoAlloc: 0,
          supervisorBlockerRows: [] as Awaited<
            ReturnType<typeof queryStaffBlockersAndReadyNoAlloc>
          >['supervisorBlockerRows'],
        }),
  ]);

  const mapped = mapStaffSummaryCore(aggregates, blockers.readyNoAlloc, blockers.supervisorBlockerRows);
  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);
  const { window, filters: filterSnapshot } = staffWindowAndFilters(filters, bucketTrunc);

  return {
    flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PUBLISHED_FLOW_LABELS[STAFF_ASSIGNMENT_FLOW_KEY] || 'تخصیص نیروی اداری',
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    ...mapped,
    meta: { notesFa: [...STAFF_META_NOTES_FA], dateField: 'updated_at' as const },
    byProvince,
    byRegion: [] as HqProcessTerritoryRow[],
    bySchool: [] as HqProcessTerritoryRow[],
    provinceMap,
    distributions,
    timeBuckets,
    sections: STAFF_FLOW_SECTIONS,
    samples: [],
    timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
  };
}
