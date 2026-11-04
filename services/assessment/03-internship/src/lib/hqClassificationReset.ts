/**
 * ریست ستاد — فرآیند کلاس‌بندی (internship.classification.v1).
 */
import { query } from '../db/index.js';
import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  deleteFlowInstance,
} from './hqInternshipReset.js';
import { CLASSIFICATION_FLOW_KEY } from './classificationFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';

export const CLASSIFICATION_FLOW_TITLE_FA =
  INTERNSHIP_PUBLISHED_FLOW_LABELS[CLASSIFICATION_FLOW_KEY] || 'کلاس‌بندی';

export { HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT, HQ_RESET_CANDIDATES_PAGE_SIZE_MAX };

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type HqClassificationResetFilters = {
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  classQuery: string;
  limit: number;
  offset: number;
};

function buildClassWhere(filters: HqClassificationResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [`oc.status NOT IN ('archived', 'deleted')`];

  if (filters.provincePath) {
    clauses.push(`(
      oc.province ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      oc.region ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      oc.school ILIKE '%' || $${p} || '%'
      OR oc.school_org_path ILIKE '%' || $${p} || '%'
      OR oc.school_local_id ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.classQuery) {
    clauses.push(`(
      oc.class_name ILIKE '%' || $${p} || '%'
      OR oc.major ILIKE '%' || $${p} || '%'
      OR oc.course_permission_id ILIKE '%' || $${p} || '%'
      OR oc.tracking_code ILIKE '%' || $${p} || '%'
      OR oc.id::text ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.classQuery);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

export async function listHqClassificationResetCandidates(filters: HqClassificationResetFilters) {
  const { where, params, nextParam } = buildClassWhere(filters);
  const countR = await query<{ total: string }>(
    `SELECT COUNT(*)::int AS total FROM internship.operational_classes oc ${where}`,
    params,
  );
  const total = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

  const listParams = [...params, filters.limit, filters.offset];
  const r = await query<Record<string, unknown>>(
    `
    SELECT
      oc.id AS operational_class_id,
      oc.class_name,
      oc.school,
      oc.school_org_path,
      oc.province,
      oc.region,
      oc.major,
      oc.grade,
      oc.academic_year,
      oc.location_scope,
      oc.period_type,
      oc.status,
      oc.classification_complete,
      oc.class_staff_status,
      oc.flow_key,
      oc.flow_instance_id,
      oc.current_node,
      oc.flow_business_state,
      oc.tracking_code,
      oc.course_permission_id,
      oc.updated_at,
      oc.created_at,
      (
        SELECT COUNT(*)::int
        FROM internship.operational_class_students s
        WHERE s.operational_class_id = oc.id AND s.status = 'active'
      ) AS student_count
    FROM internship.operational_classes oc
    ${where}
    ORDER BY oc.updated_at DESC NULLS LAST
    LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `,
    listParams,
  );

  return {
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      classQuery: filters.classQuery || null,
    },
    operationalClasses: r.rows,
    flowKey: CLASSIFICATION_FLOW_KEY,
    flowTitleFa: CLASSIFICATION_FLOW_TITLE_FA,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      page: filters.limit > 0 ? Math.floor(filters.offset / filters.limit) + 1 : 1,
      totalPages: filters.limit > 0 ? Math.max(1, Math.ceil(total / filters.limit)) : 1,
      total,
    },
  };
}

export async function resetOperationalClass(operationalClassId: string): Promise<{
  operationalClassId: string;
  deletedFlowInstance: boolean;
}> {
  const id = str(operationalClassId);
  if (!id) throw new Error('operationalClassId الزامی است');

  const chk = await query<{
    id: string;
    flow_key: string | null;
    flow_instance_id: string | null;
  }>(
    `SELECT id, flow_key, flow_instance_id
     FROM internship.operational_classes
     WHERE id = $1`,
    [id],
  );
  const row = chk.rows[0];
  if (!row) throw new Error('کلاس یافت نشد');

  const flowKey = str(row.flow_key);
  if (flowKey && flowKey !== CLASSIFICATION_FLOW_KEY) {
    throw new Error('این ردیف از فرآیند کلاس‌بندی نیست');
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

  await query(`DELETE FROM internship.operational_classes WHERE id = $1`, [id]);
  return { operationalClassId: id, deletedFlowInstance };
}

export async function resetOperationalClassesBulk(operationalClassIds: string[]): Promise<{
  reset: number;
  failed: Array<{ operationalClassId: string; message: string }>;
}> {
  const ids = [...new Set(operationalClassIds.map((v) => str(v)).filter(Boolean))];
  let reset = 0;
  const failed: Array<{ operationalClassId: string; message: string }> = [];
  for (const id of ids) {
    try {
      await resetOperationalClass(id);
      reset += 1;
    } catch (e) {
      failed.push({
        operationalClassId: id,
        message: e instanceof Error ? e.message : 'خطای ناشناخته',
      });
    }
  }
  return { reset, failed };
}
