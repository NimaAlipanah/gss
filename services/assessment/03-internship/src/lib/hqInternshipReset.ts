/**
 * ریست ستاد — فلوهای مجوز زمان‌بندی کارورزی (internship.request.approval.v1).
 * هم‌تراز با پیش‌ثبت‌نام /hq/reset/*.
 */
import { query } from '../db/index.js';
import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { enrichHqResetCaseRows, enrichHqResetPermitRows } from './hqResetEnrichment.js';

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://127.0.0.1:4021').replace(/\/+$/, '');
const FLOW_INTERNAL_BASE = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/internal-flow`;

export const HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT = 50;
export const HQ_RESET_CANDIDATES_PAGE_SIZE_MAX = 100;

export const INTERNSHIP_PERMIT_FLOW_TITLE_FA = 'فرآیند کسب مجوز زمان‌بندی کارورزی و کارآموزی';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** آیتم JSONB پرونده که با item_id مجوز هم‌خوان است */
const SQL_MATCHED_CASE_ITEM_ELEM = `(
  SELECT elem
  FROM jsonb_array_elements(COALESCE(tc.items, '[]'::jsonb)) elem
  WHERE COALESCE(elem->>'id', '') = COALESCE(pr.item_id, '')
  LIMIT 1
)`;

/** استخراج کد مدرسه (local_id) از form_data، آیتم پرونده، یا پرونده */
export const SQL_SCHOOL_CODE_DISPLAY = `COALESCE(
  NULLIF(BTRIM(pr.form_data->>'schoolLocalId'), ''),
  NULLIF(BTRIM(pr.form_data->>'schoolCode'), ''),
  NULLIF(BTRIM(pr.form_data->>'school_local_id'), ''),
  NULLIF(BTRIM(pr.form_data->>'localId'), ''),
  NULLIF(BTRIM(pr.form_data->>'schoolId'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'schoolLocalId'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'schoolCode'), '')
)`;

const SQL_CASE_TITLE_DISPLAY = `COALESCE(
  NULLIF(BTRIM(tc.case_title), ''),
  NULLIF(BTRIM(pr.form_data->>'caseTitle'), ''),
  NULLIF(BTRIM(pr.form_data->>'case_title'), ''),
  NULLIF(BTRIM(tc.case_description), ''),
  CASE WHEN pr.case_id IS NOT NULL THEN 'پرونده ' || LEFT(pr.case_id::text, 8) ELSE NULL END
)`;

const SQL_MANAGER_NAME_DISPLAY = `COALESCE(
  NULLIF(BTRIM(tc.manager_name), ''),
  NULLIF(BTRIM(pr.form_data->>'managerName'), ''),
  NULLIF(BTRIM(pr.manager_user_id), '')
)`;

export const SQL_SCHOOL_NAME_DISPLAY = `COALESCE(
  NULLIF(BTRIM(pr.form_data->>'schoolName'), ''),
  NULLIF(BTRIM(pr.form_data->>'school_name'), ''),
  NULLIF(BTRIM(tc.school), ''),
  NULLIF(BTRIM(pr.school), ''),
  NULLIF(BTRIM(pr.form_data->>'school'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'schoolName'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'school'), '')
)`;

const SQL_PERIOD_TYPE_DISPLAY = `COALESCE(
  NULLIF(BTRIM(pr.period_type), ''),
  NULLIF(BTRIM(pr.form_data->>'periodType'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'periodType'), '')
)`;

const SQL_LOCATION_SCOPE_DISPLAY = `COALESCE(
  NULLIF(BTRIM(pr.location_scope), ''),
  NULLIF(BTRIM(pr.form_data->>'locationScope'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'locationScope'), '')
)`;

const SQL_COURSE_ROUTE_DISPLAY = `COALESCE(
  NULLIF(BTRIM(pr.course_route), ''),
  NULLIF(BTRIM(pr.form_data->>'courseRoute'), ''),
  NULLIF(BTRIM((${SQL_MATCHED_CASE_ITEM_ELEM})->>'courseRoute'), '')
)`;

export async function flowInternalFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; json: T }> {
  const secret = str(process.env.FLOW_RUNTIME_INTERNAL_SECRET);
  if (!secret) {
    throw new Error('FLOW_RUNTIME_INTERNAL_SECRET در سرویس کارورزی تنظیم نشده است');
  }
  const url = `${FLOW_INTERNAL_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-internal-secret': secret,
      ...(init?.headers || {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, json };
}

export async function deleteFlowInstance(instanceId: string): Promise<{ ok: boolean; status: number }> {
  const del = await flowInternalFetch<{ ok?: boolean }>(
    `/instances/${encodeURIComponent(instanceId)}`,
    { method: 'DELETE' },
  );
  return { ok: del.ok || del.status === 404, status: del.status };
}

async function deletePermitDomainRows(instanceId: string): Promise<void> {
  await query(`DELETE FROM internship.permit_request_events WHERE instance_id = $1`, [instanceId]);
  await query(`DELETE FROM internship.permit_requests WHERE instance_id = $1`, [instanceId]);
}

function resetPermissionItem(item: Record<string, unknown>): Record<string, unknown> {
  const next = { ...item };
  delete next.flowInstanceId;
  delete next.permitNumber;
  delete next.issuedAt;
  next.state = 'draft_stage_1';
  next.currentStage = 1;
  next.isLocked = false;
  return next;
}

function deriveCaseStatusFromItems(items: Array<Record<string, unknown>>): string {
  if (!items.length) return 'draft';
  const allLocked = items.every((it) => Boolean(it.isLocked));
  if (!allLocked) return 'in_progress';
  const anyApproved = items.some((it) => String(it.state || '') === 'approved_final');
  return anyApproved ? 'approved' : 'rejected';
}

async function recomputeCaseAfterItemChange(caseId: string): Promise<void> {
  const r = await query<{ items: unknown; status: string }>(
    `SELECT items, status FROM internship.timing_permission_cases WHERE id = $1`,
    [caseId],
  );
  const row = r.rows[0];
  if (!row) return;
  const items = Array.isArray(row.items) ? (row.items as Array<Record<string, unknown>>) : [];
  const hasAnyFlow = items.some((it) => str(it.flowInstanceId));
  const nextStatus = hasAnyFlow ? deriveCaseStatusFromItems(items) : 'draft';
  await query(
    `UPDATE internship.timing_permission_cases
     SET items = $2::jsonb,
         status = $3,
         flow_key = CASE WHEN $4 THEN flow_key ELSE NULL END,
         updated_at = NOW()
     WHERE id = $1`,
    [caseId, JSON.stringify(items), nextStatus, hasAnyFlow],
  );
}

/** پرونده‌های in_progress بدون فلو/مجوز فعال — معمولاً بعد از ریست ناقص */
async function repairOrphanInProgressCase(caseId: string): Promise<void> {
  const id = str(caseId);
  if (!id) return;
  const r = await query<{ items: unknown; status: string }>(
    `SELECT items, status FROM internship.timing_permission_cases WHERE id = $1`,
    [id],
  );
  const row = r.rows[0];
  if (!row || row.status === 'draft') return;

  const items = Array.isArray(row.items) ? (row.items as Array<Record<string, unknown>>) : [];
  const hasFlowInItems = items.some((it) => str(it.flowInstanceId));
  if (hasFlowInItems) return;

  const prR = await query<{ c: string }>(
    `SELECT COUNT(*)::int AS c FROM internship.permit_requests WHERE case_id = $1`,
    [id],
  );
  const permitCount = parseInt(prR.rows[0]?.c ?? '0', 10) || 0;
  if (permitCount > 0) return;

  const resetItems = items.map((it) => resetPermissionItem(it));
  await query(
    `UPDATE internship.timing_permission_cases
     SET status = 'draft',
         flow_key = NULL,
         items = $2::jsonb,
         updated_at = NOW()
     WHERE id = $1`,
    [id, JSON.stringify(resetItems)],
  );
}

export async function repairOrphanInProgressCases(): Promise<{ repaired: number }> {
  const r = await query<{ id: string }>(
    `SELECT tc.id
     FROM internship.timing_permission_cases tc
     WHERE tc.status <> 'draft'
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(tc.items) elem
         WHERE COALESCE(elem->>'flowInstanceId', '') <> ''
       )
       AND NOT EXISTS (
         SELECT 1 FROM internship.permit_requests pr WHERE pr.case_id = tc.id
       )`,
  );
  for (const row of r.rows) {
    await repairOrphanInProgressCase(row.id);
  }
  return { repaired: r.rows.length };
}

export type HqResetFilters = {
  academicYearId: string;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  kind: 'permits' | 'cases';
  limit: number;
  offset: number;
};

function buildPermitWhere(filters: HqResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [INTERNSHIP_FLOW_KEY];
  let p = startParam + 1;
  const clauses: string[] = [
    `pr.flow_key = $1`,
    `(pr.submitted_at IS NOT NULL OR pr.status NOT IN ('DRAFT', 'draft'))`,
  ];

  if (filters.academicYearId) {
    clauses.push(`(
      NULLIF(BTRIM(tc.academic_year), '') = $${p}
      OR NULLIF(BTRIM(pr.form_data->>'academicYear'), '') = $${p}
    )`);
    params.push(filters.academicYearId);
    p += 1;
  }
  if (filters.provincePath) {
    clauses.push(`(
      pr.province ILIKE $${p} || '%'
      OR tc.province ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      pr.region ILIKE $${p} || '%'
      OR tc.region ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      ${SQL_SCHOOL_CODE_DISPLAY} ILIKE $${p}
      OR pr.school ILIKE '%' || $${p} || '%'
      OR tc.school ILIKE '%' || $${p} || '%'
      OR NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), '') ILIKE '%' || $${p} || '%'
    )`);
    params.push(`%${filters.schoolCode}%`);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

function buildCaseWhere(filters: HqResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    `(
      tc.status <> 'draft'
      OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(tc.items) elem
        WHERE COALESCE(elem->>'flowInstanceId', '') <> ''
      )
      OR EXISTS (
        SELECT 1 FROM internship.permit_requests pr0 WHERE pr0.case_id = tc.id
      )
    )`,
  ];

  if (filters.academicYearId) {
    clauses.push(`NULLIF(BTRIM(tc.academic_year), '') = $${p}`);
    params.push(filters.academicYearId);
    p += 1;
  }
  if (filters.provincePath) {
    clauses.push(`tc.province ILIKE $${p} || '%'`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`tc.region ILIKE $${p} || '%'`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      tc.school ILIKE '%' || $${p} || '%'
      OR EXISTS (
        SELECT 1 FROM internship.permit_requests pr2
        WHERE pr2.case_id = tc.id
          AND (
            ${SQL_SCHOOL_CODE_DISPLAY.replace(/pr\./g, 'pr2.')} ILIKE $${p}
            OR pr2.school ILIKE '%' || $${p} || '%'
          )
      )
    )`);
    params.push(`%${filters.schoolCode}%`);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

export async function listHqResetCandidates(req: AuthenticatedRequest, filters: HqResetFilters) {
  await repairOrphanInProgressCases();

  const permitRows: Record<string, unknown>[] = [];
  const caseRows: Record<string, unknown>[] = [];
  let permitTotal = 0;
  let caseTotal = 0;

  if (filters.kind === 'permits') {
    const { where, params, nextParam } = buildPermitWhere(filters);
    const countR = await query<{ total: string }>(
      `SELECT COUNT(*)::int AS total
       FROM internship.permit_requests pr
       LEFT JOIN internship.timing_permission_cases tc ON tc.id = pr.case_id
       ${where}`,
      params,
    );
    permitTotal = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

    const listParams = [...params, filters.limit, filters.offset];
    const q = `
      SELECT
        pr.instance_id,
        pr.flow_key,
        pr.status,
        pr.current_node,
        pr.case_id,
        pr.item_id,
        pr.manager_user_id,
        ${SQL_SCHOOL_NAME_DISPLAY} AS school,
        pr.region,
        pr.province,
        ${SQL_PERIOD_TYPE_DISPLAY} AS period_type,
        ${SQL_LOCATION_SCOPE_DISPLAY} AS location_scope,
        ${SQL_COURSE_ROUTE_DISPLAY} AS course_route,
        pr.submitted_at,
        pr.updated_at,
        ${SQL_SCHOOL_CODE_DISPLAY} AS school_code_display,
        ${SQL_CASE_TITLE_DISPLAY} AS case_title,
        ${SQL_MANAGER_NAME_DISPLAY} AS manager_name,
        NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), '') AS school_org_path,
        NULLIF(BTRIM(tc.academic_year), '') AS academic_year
      FROM internship.permit_requests pr
      LEFT JOIN internship.timing_permission_cases tc ON tc.id = pr.case_id
      ${where}
      ORDER BY pr.updated_at DESC NULLS LAST
      LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `;
    const r = await query<Record<string, unknown>>(q, listParams);
    permitRows.push(...r.rows);
    await enrichHqResetPermitRows(req, permitRows);
  }

  if (filters.kind === 'cases') {
    const { where, params, nextParam } = buildCaseWhere(filters);
    const countR = await query<{ total: string }>(
      `SELECT COUNT(*)::int AS total FROM internship.timing_permission_cases tc ${where}`,
      params,
    );
    caseTotal = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

    const listParams = [...params, filters.limit, filters.offset];
    const q = `
      SELECT
        tc.id AS case_id,
        COALESCE(NULLIF(BTRIM(tc.case_title), ''), 'پرونده ' || LEFT(tc.id::text, 8)) AS case_title,
        tc.manager_id,
        COALESCE(NULLIF(BTRIM(tc.manager_name), ''), tc.manager_id) AS manager_name,
        NULLIF(BTRIM(tc.school), '') AS school,
        tc.region,
        tc.province,
        tc.academic_year,
        tc.status,
        tc.flow_key,
        tc.updated_at,
        (
          SELECT COUNT(*)::int FROM jsonb_array_elements(tc.items) elem
          WHERE COALESCE(elem->>'flowInstanceId', '') <> ''
        ) AS active_permit_count,
        (
          SELECT ${SQL_SCHOOL_CODE_DISPLAY.replace(/pr\./g, 'prx.')}
          FROM internship.permit_requests prx
          WHERE prx.case_id = tc.id
          ORDER BY prx.updated_at DESC NULLS LAST
          LIMIT 1
        ) AS school_code_display
      FROM internship.timing_permission_cases tc
      ${where}
      ORDER BY tc.updated_at DESC NULLS LAST
      LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `;
    const r = await query<Record<string, unknown>>(q, listParams);
    caseRows.push(...r.rows);
    await enrichHqResetCaseRows(req, caseRows);
  }

  const totalForKind = filters.kind === 'permits' ? permitTotal : caseTotal;

  return {
    academicYearId: filters.academicYearId,
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      kind: filters.kind,
    },
    permitRequests: permitRows,
    timingCases: caseRows,
    flowKey: INTERNSHIP_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PERMIT_FLOW_TITLE_FA,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      page: filters.limit > 0 ? Math.floor(filters.offset / filters.limit) + 1 : 1,
      totalPages: filters.limit > 0 ? Math.max(1, Math.ceil(totalForKind / filters.limit)) : 1,
      permitTotal,
      caseTotal,
      total: totalForKind,
    },
  };
}

export async function resetPermitInstance(instanceId: string): Promise<void> {
  const id = str(instanceId);
  if (!id) throw new Error('instanceId الزامی است');

  const chk = await query<{ flow_key: string; case_id: string | null; item_id: string | null }>(
    `SELECT flow_key, case_id, item_id FROM internship.permit_requests WHERE instance_id = $1`,
    [id],
  );
  const row = chk.rows[0];
  if (!row) {
    throw new Error('مجوز در دامنه کارورزی یافت نشد');
  }
  if (row.flow_key !== INTERNSHIP_FLOW_KEY) {
    throw new Error('این نمونه از فلو مجوز کارورزی نیست');
  }

  const flowDel = await deleteFlowInstance(id);
  if (!flowDel.ok) {
    throw new Error('حذف نمونهٔ فلو ناموفق بود؛ ردیف دامنه دست‌نخورده است');
  }

  await deletePermitDomainRows(id);

  const caseId = str(row.case_id);
  const itemId = str(row.item_id);
  if (caseId && itemId) {
    const caseR = await query<{ items: unknown }>(
      `SELECT items FROM internship.timing_permission_cases WHERE id = $1`,
      [caseId],
    );
    const caseRow = caseR.rows[0];
    if (caseRow && Array.isArray(caseRow.items)) {
      const items = (caseRow.items as Array<Record<string, unknown>>).map((it) =>
        String(it.id) === itemId ? resetPermissionItem(it) : it,
      );
      await query(
        `UPDATE internship.timing_permission_cases SET items = $2::jsonb, updated_at = NOW() WHERE id = $1`,
        [caseId, JSON.stringify(items)],
      );
      await recomputeCaseAfterItemChange(caseId);
      await repairOrphanInProgressCase(caseId);
    }
  }
}

export async function resetTimingCase(caseId: string): Promise<{ deletedInstances: number }> {
  const id = str(caseId);
  if (!id) throw new Error('caseId الزامی است');

  const caseR = await query<{ items: unknown; flow_key: string | null }>(
    `SELECT items, flow_key FROM internship.timing_permission_cases WHERE id = $1`,
    [id],
  );
  const caseRow = caseR.rows[0];
  if (!caseRow) throw new Error('پروندهٔ مجوز یافت نشد');

  const instanceIds = new Set<string>();
  if (Array.isArray(caseRow.items)) {
    for (const it of caseRow.items as Array<Record<string, unknown>>) {
      const iid = str(it.flowInstanceId);
      if (iid) instanceIds.add(iid);
    }
  }

  const prR = await query<{ instance_id: string }>(
    `SELECT instance_id FROM internship.permit_requests WHERE case_id = $1`,
    [id],
  );
  for (const pr of prR.rows) {
    const iid = str(pr.instance_id);
    if (iid) instanceIds.add(iid);
  }

  for (const iid of instanceIds) {
    const flowDel = await deleteFlowInstance(iid);
    if (!flowDel.ok) {
      throw new Error(`حذف نمونهٔ فلو ${iid} ناموفق بود؛ پرونده دست‌نخورده است`);
    }
    await deletePermitDomainRows(iid);
  }

  await query(`DELETE FROM internship.timing_permission_history WHERE case_id = $1`, [id]);

  const resetItems = Array.isArray(caseRow.items)
    ? (caseRow.items as Array<Record<string, unknown>>).map((it) => resetPermissionItem(it))
    : [];

  await query(
    `UPDATE internship.timing_permission_cases
     SET status = 'draft',
         flow_key = NULL,
         items = $2::jsonb,
         updated_at = NOW()
     WHERE id = $1`,
    [id, JSON.stringify(resetItems)],
  );

  return { deletedInstances: instanceIds.size };
}

export async function resetTimingCasesBulk(
  caseIds: string[],
): Promise<{ reset: number; failed: Array<{ caseId: string; message: string }> }> {
  const unique = [...new Set(caseIds.map(str).filter(Boolean))];
  if (!unique.length) throw new Error('caseIds خالی است');
  if (unique.length > HQ_RESET_CANDIDATES_PAGE_SIZE_MAX) {
    throw new Error(`حداکثر ${HQ_RESET_CANDIDATES_PAGE_SIZE_MAX} پرونده در هر درخواست`);
  }

  const failed: Array<{ caseId: string; message: string }> = [];
  let reset = 0;
  for (const caseId of unique) {
    try {
      await resetTimingCase(caseId);
      reset += 1;
    } catch (e) {
      failed.push({ caseId, message: e instanceof Error ? e.message : String(e) });
    }
  }
  if (!reset && failed.length) {
    throw new Error(failed[0]?.message || 'ریست پرونده‌ها ناموفق بود');
  }
  return { reset, failed };
}
