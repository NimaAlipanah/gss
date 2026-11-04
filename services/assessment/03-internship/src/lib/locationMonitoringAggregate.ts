import { query } from '../db/index.js';
import type { MonitoringScopeOk } from './internshipMonitoringScope.js';
import { SQL_LOCATION_SCHOOL_KEY_LR } from './internshipMonitoringScope.js';
import {
  buildPermitTerritoryShells,
  type PermitAggRow,
} from './internshipMonitoringAggregate.js';
import { LOCATION_MONITORING_VISIBLE_SQL } from './locationMonitoringVisibility.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from './majorDisplay.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';

export type LocationRegistrationListRow = {
  id: string;
  student_user_id: string;
  student_name: string;
  school_org_path: string;
  school: string;
  province: string;
  region: string;
  status: string;
  org_name: string;
  org_type: string;
  assigned_by_manager: boolean;
  manager_decision_at: string | null;
  form_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  flow_instance_id: string | null;
  current_node: string | null;
  flow_key: string | null;
};

const BASE_LOCATION_WHERE = LOCATION_MONITORING_VISIBLE_SQL;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(fd: Record<string, unknown>, key: string): string {
  return str(fd[key]);
}

export async function queryLocationMonitoringAggRows(scope: MonitoringScopeOk): Promise<PermitAggRow[]> {
  const aggSql = `
    SELECT
      ${SQL_LOCATION_SCHOOL_KEY_LR} AS school_key,
      lr.status,
      COUNT(*)::int AS c
    FROM internship.location_registrations lr
    WHERE ${BASE_LOCATION_WHERE}
    ${scope.extraWhereSql}
    GROUP BY 1, 2
  `;
  const agg = await query<PermitAggRow>(aggSql, scope.params);
  return agg.rows;
}

export function buildLocationTerritoryTree(aggRows: PermitAggRow[]) {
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

export function mapLocationMonitoringListRow(r: LocationRegistrationListRow) {
  const fd = r.form_data && typeof r.form_data === 'object' ? r.form_data : {};
  const majorRaw = fdStr(fd, 'major') || fdStr(fd, 'majorCode') || '';
  const majorCode = fdStr(fd, 'majorCode') || (/^\d+$/.test(majorRaw) ? majorRaw : '');
  const majorTitle = fdStr(fd, 'majorTitle') || '';
  return {
    registrationId: r.id,
    flowKey: str(r.flow_key) || LOCATION_REGISTRATION_FLOW_KEY,
    flowInstanceId: str(r.flow_instance_id) || null,
    currentNode: str(r.current_node) || null,
    studentUserId: r.student_user_id,
    studentName: r.student_name,
    nationalId: fdStr(fd, 'nationalId') || fdStr(fd, 'natCode') || null,
    schoolName: r.school,
    schoolKey: r.school_org_path,
    province:
      fdStr(fd, 'homeProvince') ||
      fdStr(fd, 'studyProvince') ||
      fdStr(fd, 'province') ||
      r.province ||
      '',
    region:
      fdStr(fd, 'homeRegion') ||
      fdStr(fd, 'studyRegion') ||
      fdStr(fd, 'region') ||
      r.region ||
      '',
    orgName: r.org_name,
    orgType: r.org_type,
    activityField: fdStr(fd, 'activityField') || null,
    grade: fdStr(fd, 'grade') || null,
    major: majorTitle || majorCode || null,
    majorCode: majorCode || null,
    status: r.status,
    assignedByManager: r.assigned_by_manager,
    managerDecisionAt: normalizeInternshipInstant(r.manager_decision_at),
    updatedAt: normalizeInternshipInstant(r.updated_at) || '',
    createdAt: normalizeInternshipInstant(r.created_at) || '',
  };
}

function extractNumericMajorId(raw: string): string | null {
  const s = str(raw);
  if (!s) return null;
  if (/^\d+$/.test(s)) return s;
  const m = s.match(/\b(\d{5,})\b/);
  return m ? m[1] : null;
}

async function enrichLocationMonitoringMajorLabels(
  items: ReturnType<typeof mapLocationMonitoringListRow>[],
): Promise<ReturnType<typeof mapLocationMonitoringListRow>[]> {
  const majorIds = items
    .map((item) => {
      const code = str((item as { majorCode?: string }).majorCode);
      if (code && /^\d+$/.test(code)) return code;
      return extractNumericMajorId(str(item.major));
    })
    .filter((id): id is string => Boolean(id));
  const displays = await resolveMajorDisplaysByIds(majorIds);
  return items.map((item) => {
    const code = str((item as { majorCode?: string }).majorCode);
    const majorId = (code && /^\d+$/.test(code) ? code : null) || extractNumericMajorId(str(item.major));
    if (!majorId) return item;
    const label = applyMajorDisplay(majorId, displays) || majorId;
    if (label === str(item.major)) return item;
    return { ...item, major: label };
  });
}

export async function listLocationMonitoringCases(input: {
  scope: MonitoringScopeOk;
  page: number;
  pageSize: number;
  nationalId?: string | null;
  status?: string | null;
}): Promise<{ items: ReturnType<typeof mapLocationMonitoringListRow>[]; total: number }> {
  const listParams: unknown[] = [...input.scope.params];
  let extra = '';

  if (input.nationalId) {
    extra += ` AND regexp_replace(COALESCE(lr.form_data->>'nationalId', lr.form_data->>'natCode', ''), '[^0-9]', '', 'g') = $${listParams.length + 1}`;
    listParams.push(input.nationalId);
  }
  if (input.status) {
    extra += ` AND LOWER(TRIM(lr.status)) = LOWER(TRIM($${listParams.length + 1}::text))`;
    listParams.push(input.status);
  }

  const countSql = `
    SELECT COUNT(*)::int AS c
    FROM internship.location_registrations lr
    WHERE ${BASE_LOCATION_WHERE}
    ${input.scope.extraWhereSql}
    ${extra}
  `;
  const countRow = await query<{ c: number }>(countSql, listParams);
  const total = countRow.rows[0]?.c ?? 0;

  const offset = (input.page - 1) * input.pageSize;
  const listSql = `
    SELECT lr.*
    FROM internship.location_registrations lr
    WHERE ${BASE_LOCATION_WHERE}
    ${input.scope.extraWhereSql}
    ${extra}
    ORDER BY lr.updated_at DESC
    LIMIT $${listParams.length + 1} OFFSET $${listParams.length + 2}
  `;
  listParams.push(input.pageSize, offset);
  const rows = await query<LocationRegistrationListRow>(listSql, listParams);
  const items = await enrichLocationMonitoringMajorLabels(rows.rows.map(mapLocationMonitoringListRow));
  return { items, total };
}

export async function lookupLocationByNationalId(input: {
  scope: MonitoringScopeOk;
  nationalId: string;
}): Promise<{ items: ReturnType<typeof mapLocationMonitoringListRow>[]; outcome: 'found' | 'not_found' | 'outside_scope' }> {
  const unrestrictedParams = [input.nationalId];
  const unrestrictedSql = `
    SELECT lr.*
    FROM internship.location_registrations lr
    WHERE ${BASE_LOCATION_WHERE}
      AND regexp_replace(COALESCE(lr.form_data->>'nationalId', lr.form_data->>'natCode', ''), '[^0-9]', '', 'g') = $1
    ORDER BY lr.updated_at DESC
    LIMIT 20
  `;
  const allRows = await query<LocationRegistrationListRow>(unrestrictedSql, unrestrictedParams);
  if (!allRows.rows.length) {
    return { items: [], outcome: 'not_found' };
  }

  const scoped = await listLocationMonitoringCases({
    scope: input.scope,
    page: 1,
    pageSize: 20,
    nationalId: input.nationalId,
  });
  if (!scoped.items.length) {
    return { items: [], outcome: 'outside_scope' };
  }
  return { items: await enrichLocationMonitoringMajorLabels(scoped.items), outcome: 'found' };
}
