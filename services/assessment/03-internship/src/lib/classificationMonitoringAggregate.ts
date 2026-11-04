import { query } from '../db/index.js';
import type { MonitoringScopeOk } from './internshipMonitoringScope.js';
import {
  buildPermitTerritoryShells,
  type PermitAggRow,
} from './internshipMonitoringAggregate.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';

export type OperationalClassListRow = {
  id: string;
  school_org_path: string;
  school: string;
  province: string;
  region: string;
  class_name: string;
  major: string;
  grade: string;
  course_permission_id: string;
  location_scope: string;
  period_type: string;
  academic_year: string;
  student_count: number;
  status: string;
  classification_complete: boolean;
  class_staff_status: string;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  flow_business_state: string | null;
  tracking_code: string | null;
  created_at: string;
  updated_at: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function queryClassificationMonitoringAggRows(
  scope: MonitoringScopeOk,
): Promise<PermitAggRow[]> {
  const aggSql = `
    SELECT
      COALESCE(NULLIF(BTRIM(oc.school_org_path), ''), 'نامشخص') AS school_key,
      COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''), 'unknown') AS status,
      COUNT(*)::int AS c
    FROM internship.operational_classes oc
    WHERE oc.status NOT IN ('archived', 'deleted')
    ${scope.extraWhereSql}
    GROUP BY 1, 2
  `;
  const agg = await query<PermitAggRow>(aggSql, scope.params);
  return agg.rows;
}

export function buildClassificationTerritoryTree(aggRows: PermitAggRow[]) {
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

export function mapClassificationMonitoringListRow(r: OperationalClassListRow) {
  return {
    operationalClassId: r.id,
    flowKey: r.flow_key || 'internship.classification.v1',
    flowInstanceId: r.flow_instance_id,
    currentNode: r.current_node,
    flowBusinessState: r.flow_business_state,
    trackingCode: r.tracking_code,
    className: r.class_name,
    schoolName: r.school,
    schoolKey: r.school_org_path,
    province: r.province,
    region: r.region,
    major: r.major,
    grade: r.grade,
    coursePermissionId: r.course_permission_id,
    locationScope: r.location_scope,
    periodType: r.period_type,
    academicYear: r.academic_year,
    studentCount: Number(r.student_count) || 0,
    status: r.status,
    classificationComplete: r.classification_complete,
    classStaffStatus: r.class_staff_status,
    staffAssignmentStatus: r.class_staff_status,
    updatedAt: normalizeInternshipInstant(r.updated_at) || '',
    createdAt: normalizeInternshipInstant(r.created_at) || '',
  };
}

export async function listClassificationMonitoringCases(input: {
  scope: MonitoringScopeOk;
  page: number;
  pageSize: number;
  status?: string | null;
  currentNode?: string | null;
}): Promise<{ items: ReturnType<typeof mapClassificationMonitoringListRow>[]; total: number }> {
  const listParams: unknown[] = [...input.scope.params];
  let extra = '';
  const statusQ = str(input.status);
  if (statusQ) {
    extra += ` AND LOWER(TRIM(COALESCE(oc.flow_business_state, oc.status, ''))) = LOWER(TRIM($${listParams.length + 1}::text))`;
    listParams.push(statusQ);
  }
  const nodeQ = str(input.currentNode);
  if (nodeQ) {
    extra += ` AND TRIM(COALESCE(oc.current_node, '')) = TRIM($${listParams.length + 1}::text)`;
    listParams.push(nodeQ);
  }

  const whereScope = input.scope.extraWhereSql;
  const baseWhere = `oc.status NOT IN ('archived', 'deleted') ${whereScope} ${extra}`;

  const countSql = `
    SELECT COUNT(*)::int AS c
    FROM internship.operational_classes oc
    WHERE ${baseWhere}
  `;
  const countRow = await query<{ c: number }>(countSql, listParams);
  const total = countRow.rows[0]?.c ?? 0;

  const offset = (input.page - 1) * input.pageSize;
  const listSql = `
    SELECT
      oc.id,
      oc.school_org_path,
      oc.school,
      oc.province,
      oc.region,
      oc.class_name,
      oc.major,
      oc.grade,
      oc.course_permission_id,
      oc.location_scope,
      oc.period_type,
      oc.academic_year,
      oc.status,
      oc.classification_complete,
      oc.class_staff_status,
      oc.flow_key,
      oc.flow_instance_id,
      oc.current_node,
      oc.flow_business_state,
      oc.tracking_code,
      oc.created_at,
      oc.updated_at,
      (
        SELECT COUNT(*)::int
        FROM internship.operational_class_students s
        WHERE s.operational_class_id = oc.id AND s.status = 'active'
      ) AS student_count
    FROM internship.operational_classes oc
    WHERE ${baseWhere}
    ORDER BY COALESCE(oc.updated_at, oc.created_at) DESC
    LIMIT $${listParams.length + 1} OFFSET $${listParams.length + 2}
  `;
  const rows = await query<OperationalClassListRow>(listSql, [
    ...listParams,
    input.pageSize,
    offset,
  ]);
  return {
    items: rows.rows.map(mapClassificationMonitoringListRow),
    total,
  };
}
