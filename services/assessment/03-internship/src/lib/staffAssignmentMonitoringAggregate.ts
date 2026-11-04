import { query } from '../db/index.js';
import type { MonitoringScopeOk } from './internshipMonitoringScope.js';
import { SQL_STAFF_ASSIGNMENT_SCHOOL_KEY_CSP } from './internshipMonitoringScope.js';
import {
  buildPermitTerritoryShells,
  type PermitAggRow,
} from './internshipMonitoringAggregate.js';
import { sqlCanonicalSchoolAdminStaffCourse } from './courseStaffHourCap.js';
import { sqlActiveStaffAssignmentProfiles } from './adminStaffProfileConsolidation.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';

export type CourseStaffProfileListRow = {
  id: string;
  course_permission_id: string;
  school_org_path: string;
  school: string;
  province: string;
  region: string;
  academic_year: string;
  timing_permission_id: string;
  workflow_status: string;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  flow_business_state: string | null;
  tracking_code: string | null;
  hour_cap_total: string | number | null;
  hour_cap_allocated: string | number | null;
  region_status: string;
  hrm_status: string;
  created_at: string;
  updated_at: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function queryStaffAssignmentMonitoringAggRows(
  scope: MonitoringScopeOk,
): Promise<PermitAggRow[]> {
  const aggSql = `
    SELECT
      ${SQL_STAFF_ASSIGNMENT_SCHOOL_KEY_CSP} AS school_key,
      COALESCE(
        NULLIF(BTRIM(csp.flow_business_state), ''),
        NULLIF(BTRIM(csp.workflow_status), ''),
        'unknown'
      ) AS status,
      COUNT(*)::int AS c
    FROM internship.course_staff_assignment_profiles csp
    WHERE ${sqlCanonicalSchoolAdminStaffCourse('csp')}
      AND ${sqlActiveStaffAssignmentProfiles('csp')}
    ${scope.extraWhereSql}
    GROUP BY 1, 2
  `;
  const agg = await query<PermitAggRow>(aggSql, scope.params);
  return agg.rows;
}

export function buildStaffAssignmentTerritoryTree(aggRows: PermitAggRow[]) {
  const { allTracks } = buildPermitTerritoryShells(aggRows);
  const statusTotals: Record<string, number> = {};
  let allSubmitted = 0;
  for (const r of aggRows) {
    allSubmitted += r.c;
    statusTotals[r.status] = (statusTotals[r.status] ?? 0) + r.c;
  }
  return {
    totals: { submitted: allSubmitted, byStatus: statusTotals },
    byProvince: allTracks,
  };
}

export function mapStaffAssignmentMonitoringListRow(r: CourseStaffProfileListRow) {
  return {
    profileId: r.id,
    flowKey: r.flow_key || STAFF_ASSIGNMENT_FLOW_KEY,
    flowInstanceId: r.flow_instance_id,
    currentNode: r.current_node,
    flowBusinessState: r.flow_business_state,
    trackingCode: r.tracking_code,
    coursePermissionId: r.course_permission_id,
    schoolName: r.school,
    schoolKey: r.school_org_path,
    province: r.province,
    region: r.region,
    academicYear: r.academic_year,
    timingPermissionId: r.timing_permission_id,
    workflowStatus: r.workflow_status,
    status: r.flow_business_state || r.workflow_status,
    regionStatus: r.region_status,
    hrmStatus: r.hrm_status,
    hourCapTotal: num(r.hour_cap_total),
    hourCapAllocated: num(r.hour_cap_allocated),
    updatedAt: normalizeInternshipInstant(r.updated_at) || '',
    createdAt: normalizeInternshipInstant(r.created_at) || '',
  };
}

export async function staffAssignmentMonitoringCaseInScope(
  profileId: string,
  scope: MonitoringScopeOk,
): Promise<boolean> {
  const id = str(profileId);
  if (!id) return false;
  const checkParams = [...scope.params, id];
  const check = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.course_staff_assignment_profiles csp
     WHERE csp.id = $${scope.params.length + 1}::uuid
       AND ${sqlCanonicalSchoolAdminStaffCourse('csp')}
       AND ${sqlActiveStaffAssignmentProfiles('csp')}
       ${scope.extraWhereSql}`,
    checkParams,
  );
  return (check.rows[0]?.c ?? 0) > 0;
}

export async function listStaffAssignmentMonitoringCases(input: {
  scope: MonitoringScopeOk;
  page: number;
  pageSize: number;
  status?: string | null;
  currentNode?: string | null;
}): Promise<{ items: ReturnType<typeof mapStaffAssignmentMonitoringListRow>[]; total: number }> {
  const listParams: unknown[] = [...input.scope.params];
  let extra = '';
  const statusQ = str(input.status);
  if (statusQ) {
    extra += ` AND LOWER(TRIM(COALESCE(csp.flow_business_state, csp.workflow_status, ''))) = LOWER(TRIM($${listParams.length + 1}::text))`;
    listParams.push(statusQ);
  }
  const nodeQ = str(input.currentNode);
  if (nodeQ) {
    extra += ` AND TRIM(COALESCE(csp.current_node, '')) = TRIM($${listParams.length + 1}::text)`;
    listParams.push(nodeQ);
  }

  const whereScope = input.scope.extraWhereSql;
  const baseWhere = `${sqlCanonicalSchoolAdminStaffCourse('csp')} AND ${sqlActiveStaffAssignmentProfiles('csp')} ${whereScope} ${extra}`;

  const countSql = `
    SELECT COUNT(*)::int AS c
    FROM internship.course_staff_assignment_profiles csp
    WHERE ${baseWhere}
  `;
  const countRow = await query<{ c: number }>(countSql, listParams);
  const total = countRow.rows[0]?.c ?? 0;

  const offset = (input.page - 1) * input.pageSize;
  const listSql = `
    SELECT csp.*
    FROM internship.course_staff_assignment_profiles csp
    WHERE ${baseWhere}
    ORDER BY COALESCE(csp.updated_at, csp.created_at) DESC
    LIMIT $${listParams.length + 1} OFFSET $${listParams.length + 2}
  `;
  const rows = await query<CourseStaffProfileListRow>(listSql, [
    ...listParams,
    input.pageSize,
    offset,
  ]);
  return {
    items: rows.rows.map(mapStaffAssignmentMonitoringListRow),
    total,
  };
}
