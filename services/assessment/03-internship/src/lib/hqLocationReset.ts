/**
 * ریست ستاد — فرآیند ثبت محل کارورزی (internship.location.registration.v1).
 */
import { query } from '../db/index.js';
import { deleteFinalizedInternshipLocation } from './finalizedInternshipLocationSnapshot.js';
import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  deleteFlowInstance,
} from './hqInternshipReset.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';

export const LOCATION_REGISTRATION_FLOW_TITLE_FA =
  INTERNSHIP_PUBLISHED_FLOW_LABELS[LOCATION_REGISTRATION_FLOW_KEY] || 'ثبت محل کارورزی';

export { HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT, HQ_RESET_CANDIDATES_PAGE_SIZE_MAX };

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type HqLocationResetFilters = {
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  studentQuery: string;
  limit: number;
  offset: number;
};

function buildLocationWhere(filters: HqLocationResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    `(
      LOWER(BTRIM(lr.status)) <> 'draft'
      OR NULLIF(BTRIM(COALESCE(lr.flow_instance_id, '')), '') IS NOT NULL
      OR NULLIF(BTRIM(COALESCE(lr.flow_key, '')), '') IS NOT NULL
    )`,
  ];

  if (filters.provincePath) {
    clauses.push(`(
      lr.province ILIKE $${p} || '%'
      OR lr.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      lr.region ILIKE $${p} || '%'
      OR lr.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      lr.school ILIKE '%' || $${p} || '%'
      OR lr.school_org_path ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(lr.form_data->>'schoolLocalId'), '') ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(lr.form_data->>'schoolCode'), '') ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.studentQuery) {
    clauses.push(`(
      lr.student_name ILIKE '%' || $${p} || '%'
      OR lr.student_user_id ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(lr.form_data->>'natCode'), '') ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(lr.form_data->>'nationalId'), '') ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(lr.form_data->>'studentCode'), '') ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.studentQuery);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

export async function listHqLocationResetCandidates(filters: HqLocationResetFilters) {
  const { where, params, nextParam } = buildLocationWhere(filters);
  const countR = await query<{ total: string }>(
    `SELECT COUNT(*)::int AS total
     FROM internship.location_registrations lr
     ${where}`,
    params,
  );
  const total = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

  const listParams = [...params, filters.limit, filters.offset];
  const r = await query<Record<string, unknown>>(
    `
    SELECT
      lr.id AS registration_id,
      lr.student_user_id,
      lr.student_name,
      lr.school,
      lr.school_org_path,
      lr.province,
      lr.region,
      lr.status,
      lr.org_name,
      lr.org_type,
      lr.assigned_by_manager,
      lr.flow_key,
      lr.flow_instance_id,
      lr.current_node,
      lr.tracking_code,
      lr.updated_at,
      lr.created_at,
      NULLIF(BTRIM(lr.form_data->>'natCode'), '') AS student_nat_code,
      NULLIF(BTRIM(lr.form_data->>'nationalId'), '') AS student_national_id,
      NULLIF(BTRIM(lr.form_data->>'workplaceLocationScope'), '') AS workplace_location_scope,
      NULLIF(BTRIM(lr.form_data->>'placementMode'), '') AS placement_mode,
      NULLIF(BTRIM(lr.form_data->>'schoolLocalId'), '') AS school_local_id
    FROM internship.location_registrations lr
    ${where}
    ORDER BY lr.updated_at DESC NULLS LAST
    LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `,
    listParams,
  );

  return {
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      studentQuery: filters.studentQuery || null,
    },
    locationRegistrations: r.rows,
    flowKey: LOCATION_REGISTRATION_FLOW_KEY,
    flowTitleFa: LOCATION_REGISTRATION_FLOW_TITLE_FA,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      page: filters.limit > 0 ? Math.floor(filters.offset / filters.limit) + 1 : 1,
      totalPages: filters.limit > 0 ? Math.max(1, Math.ceil(total / filters.limit)) : 1,
      total,
    },
  };
}

export async function resetLocationRegistration(registrationId: string): Promise<{
  registrationId: string;
  deletedFlowInstance: boolean;
}> {
  const id = str(registrationId);
  if (!id) throw new Error('registrationId الزامی است');

  const chk = await query<{
    id: string;
    flow_key: string | null;
    flow_instance_id: string | null;
    status: string;
  }>(
    `SELECT id, flow_key, flow_instance_id, status
     FROM internship.location_registrations
     WHERE id = $1`,
    [id],
  );
  const row = chk.rows[0];
  if (!row) {
    throw new Error('ثبت محل در دامنه کارورزی یافت نشد');
  }

  const flowKey = str(row.flow_key);
  if (flowKey && flowKey !== LOCATION_REGISTRATION_FLOW_KEY) {
    throw new Error('این ردیف از فرآیند ثبت محل کارورزی نیست');
  }

  const instanceId = str(row.flow_instance_id);
  let deletedFlowInstance = false;
  if (instanceId) {
    const flowDel = await deleteFlowInstance(instanceId);
    if (!flowDel.ok) {
      throw new Error('حذف نمونهٔ فلو ناموفق بود؛ ردیف دامنه دست‌نخورده است');
    }
    deletedFlowInstance = true;
  }

  try {
    await deleteFinalizedInternshipLocation(id);
  } catch (err) {
    console.error('[internship] hq location reset finalized cleanup:', err);
  }

  await query(`DELETE FROM internship.location_registration_events WHERE registration_id = $1`, [id]);

  await query(
    `UPDATE internship.location_registrations SET
       status = 'draft',
       org_name = '',
       org_type = '',
       assigned_by_manager = false,
       manager_decision_by = NULL,
       manager_decision_at = NULL,
       manager_decision_note = '',
       correction_note = '',
       rejection_note = '',
       form_data = '{}'::jsonb,
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       tracking_code = NULL,
       updated_at = NOW()
     WHERE id = $1`,
    [id],
  );

  return { registrationId: id, deletedFlowInstance };
}

export async function resetLocationRegistrationsBulk(registrationIds: string[]): Promise<{
  reset: number;
  failed: Array<{ registrationId: string; message: string }>;
}> {
  const ids = [...new Set(registrationIds.map((v) => str(v)).filter(Boolean))];
  let reset = 0;
  const failed: Array<{ registrationId: string; message: string }> = [];
  for (const id of ids) {
    try {
      await resetLocationRegistration(id);
      reset += 1;
    } catch (e) {
      failed.push({
        registrationId: id,
        message: e instanceof Error ? e.message : 'خطای ناشناخته',
      });
    }
  }
  return { reset, failed };
}
