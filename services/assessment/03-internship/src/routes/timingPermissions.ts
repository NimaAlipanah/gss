import { Router, type IRouter, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import type { PermissionItem, StageRole } from '../lib/workflow.js';
import {
  INTERNSHIP_FLOW_KEY,
  INTERNSHIP_SUBJECT_TYPE,
  computeCourseRoute,
  driveManagerSubmission,
  ensureHumanTask,
  flowActorRoleForReviewStage,
  getInstance,
  getInternshipFlowCatalog,
  getTasksForReviewStage,
  legacyStageKeyFromReviewStage,
  nodeToItemState,
  parseSubjectId,
  pump,
  resolveReviewStage,
  reviewStagesForActiveRole,
  startInstance,
  subjectIdFor,
  submitForm,
  type InternshipReviewStageDto,
} from '../lib/flowRuntime.js';
import {
  applyStageDecision,
  recordPermitEvent,
  upsertPermitRequest,
} from '../lib/permitRequestsRepo.js';
import { buildInternshipPermitNumber } from '../lib/permitNumber.js';
import {
  assertExpertTerritoryAllowed,
  expertOrgPathFromRequest,
  filterInternshipTasksForExpertScope,
  loadSchoolOrgPathsForSubjects,
  resolveSchoolOrgPathForSubject,
} from '../lib/internshipExpertTerritory.js';
import { isSchoolOrgPath, normalizeOrgPath, provincePathFromOrgPath, regionPathFromOrgPath } from '../lib/orgPath.js';
import { fetchOrganDetailsByPathsMap } from '../lib/baseEntityClient.js';
import {
  parseStagetypeIdFromOrganPayload,
  schoolStageTypeLabelFa,
} from '../lib/monitoringTerritoryPresentation.js';
import {
  assertExpertDecisionAllowed,
  assertFlowAvailability,
  assertSchoolManagerSubmitAllowed,
} from '../lib/internshipReviewGate.js';
import {
  assertModuleWriteAccess,
  assertTimingKartablWriteAccess,
  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
} from '../lib/internshipModuleAccess.js';
import { sanitizeTimingPermissionDraftItems } from '../lib/timingPermissionDraftSanitize.js';
import { assertTimingCaseViewAccess } from '../lib/timingCaseViewAccess.js';
import { validateTimingPermissionItemsForSubmit } from '../lib/timingPermissionItemValidation.js';
import { assertTimingCaseCancelAllowed } from '../lib/timingCaseCancelGuard.js';
import { resolveTimingPermissionManagerContext } from '../lib/timingPermissionManagerContext.js';
import { normalizeInternshipInstant } from '../lib/internshipTehranTime.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import {
  getTimingPermitItemPostCompletionActions,
  requestTimingPermitItemRevision,
  revokeTimingPermitItem,
} from '../lib/timingPermitItemPostCompletionService.js';
import { isPermitItemTerminalSuccess } from '../lib/timingPermitItemPostCompletion.js';
import {
  applyDirectIssueFinalization,
  isDirectIssueRoute,
  persistDirectIssueHealForCase,
  persistDirectIssueHealForCases,
} from '../lib/timingDirectIssueFinalize.js';

const FLOW_VERSION = 2;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

/** وضعیت بیزینسی ردیف per-instance از روی نود/وضعیت runtime */
function permitStatus(node: string, runtimeStatus: string, courseRoute?: string): string {
  if (courseRoute === 'no_permit') return 'ISSUED';
  if (runtimeStatus === 'COMPLETED') {
    if (node === 'end_issued' || node === 'end_no_permit_required') return 'ISSUED';
    if (node === 'end_rejected') return 'REJECTED';
    if (node === 'end_draft_saved') return 'DRAFT';
    return 'COMPLETED';
  }
  return 'IN_PROGRESS';
}

const router: IRouter = Router();

interface CaseRow {
  id: string;
  case_title: string;
  case_description: string;
  manager_id: string;
  manager_name: string;
  school: string;
  region: string;
  province: string;
  academic_year: string;
  status: string;
  flow_key: string | null;
  flow_instance_id: string | null;
  items: PermissionItem[];
  created_at: string;
  updated_at: string;
  /** مسیر سازمانی مدرسه — برای پیش‌نویس‌ها (بدون permit_requests) الزامی است */
  school_org_path?: string;
  school_stage_type_label?: string | null;
  history?: Array<{
    id: string;
    itemId: string | null;
    actorId: string;
    actorRole: string;
    action: string;
    stage: number | null;
    comment: string;
    createdAt: string;
  }>;
}

async function loadCaseDomainHistory(caseId: string): Promise<NonNullable<CaseRow['history']>> {
  const r = await query<{
    id: string;
    item_id: string | null;
    actor_id: string;
    actor_role: string;
    action: string;
    stage: number | null;
    comment: string;
    created_at: string;
  }>(
    `SELECT id::text AS id, item_id, actor_id, actor_role, action, stage, comment, created_at
     FROM internship.timing_permission_history
     WHERE case_id = $1::uuid
     ORDER BY created_at ASC, id ASC`,
    [caseId],
  );
  return r.rows.map((row) => ({
    id: String(row.id),
    itemId: row.item_id ? String(row.item_id) : null,
    actorId: String(row.actor_id || ''),
    actorRole: String(row.actor_role || ''),
    action: String(row.action || ''),
    stage: row.stage,
    comment: String(row.comment || ''),
    createdAt: normalizeInternshipInstant(row.created_at) ?? String(row.created_at || ''),
  }));
}

function serializeTimingCase(row: CaseRow): CaseRow {
  return {
    ...row,
    created_at: normalizeInternshipInstant(row.created_at) ?? String(row.created_at ?? ''),
    updated_at: normalizeInternshipInstant(row.updated_at) ?? String(row.updated_at ?? ''),
  };
}

function serializeTimingCases(rows: CaseRow[]): CaseRow[] {
  return rows.map(serializeTimingCase);
}

function subjectKeyForCaseItem(caseId: string, itemId: string): string {
  return `${caseId}::${itemId}`;
}

async function attachSchoolOrgPaths(req: AuthenticatedRequest, cases: CaseRow[]): Promise<CaseRow[]> {
  if (!cases.length) return cases;
  const keys: { caseId: string; itemId: string; instanceId?: string }[] = [];
  for (const row of cases) {
    for (const it of row.items || []) {
      keys.push({
        caseId: row.id,
        itemId: String(it.id),
        instanceId: it.flowInstanceId ? String(it.flowInstanceId) : undefined,
      });
    }
  }
  const pathBySubject = await loadSchoolOrgPathsForSubjects(keys);
  const withPaths = cases.map((row) => {
    const persisted = String(row.school_org_path || '').trim();
    const first = (row.items || [])[0];
    const fromSubject = first
      ? pathBySubject.get(subjectKeyForCaseItem(row.id, String(first.id))) || ''
      : '';
    const schoolOrgPath = fromSubject || persisted;
    return schoolOrgPath ? { ...row, school_org_path: schoolOrgPath } : row;
  });

  const schoolPaths = [
    ...new Set(withPaths.map((row) => String(row.school_org_path || '').trim()).filter(Boolean)),
  ];
  if (!schoolPaths.length) return withPaths;

  const organDetails = await fetchOrganDetailsByPathsMap(req, schoolPaths);
  return withPaths.map((row) => {
    const path = String(row.school_org_path || '').trim();
    if (!path) return row;
    const stageTypeId = parseStagetypeIdFromOrganPayload(organDetails[path]);
    const school_stage_type_label = schoolStageTypeLabelFa(stageTypeId);
    return school_stage_type_label ? { ...row, school_stage_type_label } : row;
  });
}

async function enrichTimingCasesFromPermitRequests(cases: CaseRow[]): Promise<CaseRow[]> {
  if (!cases.length) return cases;
  const caseIds = cases.map((c) => c.id);
  const r = await query<{
    case_id: string;
    item_id: string;
    tracking_code: string | null;
    issued_at: string | null;
  }>(
    `SELECT case_id, item_id, tracking_code, issued_at
     FROM internship.permit_requests
     WHERE case_id = ANY($1::uuid[])`,
    [caseIds],
  );
  const byKey = new Map<string, { tracking_code: string | null; issued_at: string | null }>();
  for (const row of r.rows) {
    byKey.set(`${row.case_id}::${row.item_id}`, {
      tracking_code: row.tracking_code,
      issued_at: row.issued_at,
    });
  }
  return cases.map((row) => {
    const items = (row.items || []).map((it) => {
      const pr = byKey.get(`${row.id}::${String(it.id)}`);
      if (!pr) return it;
      const next: PermissionItem = { ...it };
      if (pr.tracking_code && !next.permitNumber) next.permitNumber = pr.tracking_code;
      if (pr.issued_at && !next.issuedAt) next.issuedAt = pr.issued_at;
      return next;
    });
    return items === row.items ? row : { ...row, items };
  });
}

function roleLevelToStage(level?: string): StageRole | null {
  if (level === 'province') return 'province';
  if (level === 'hq') return 'hq';
  if (level === 'district' || level === 'school') return 'region';
  return null;
}

/** fallback وقتی iamRoleBindings هنوز در spec DB نیست */
function expertStageRoleLegacy(req: AuthenticatedRequest): StageRole | null {
  const active = String(req.user?.activeRole || '').toLowerCase();
  if (active.includes('region')) return 'region';
  if (active.includes('province')) return 'province';
  if (active.includes('hq') || active.includes('staff') || active.includes('app-manager')) return 'hq';
  return roleLevelToStage(req.user?.role?.level);
}

/** مرحلهٔ بررسی کارشناس از catalog منتشرشده + نقش فعال */
async function resolveExpertReviewStage(
  req: AuthenticatedRequest,
): Promise<InternshipReviewStageDto | null> {
  const catalog = await getInternshipFlowCatalog(req);
  const fromCatalog = reviewStagesForActiveRole(catalog, req.user?.activeRole, req);
  if (fromCatalog.length === 1) return fromCatalog[0]!;
  if (fromCatalog.length > 1) return fromCatalog[0]!;

  const legacy = expertStageRoleLegacy(req);
  if (!legacy) return null;
  return resolveReviewStage(catalog, legacy);
}

async function loadCase(id: string): Promise<CaseRow | null> {
  if (!isUuid(id)) return null;
  const r = await query<CaseRow>(
    `SELECT * FROM internship.timing_permission_cases WHERE id = $1`,
    [id],
  );
  return r.rows[0] ?? null;
}

async function recordHistory(
  caseId: string,
  itemId: string | null,
  actorId: string,
  actorRole: string,
  action: string,
  stage: number | null,
  comment: string,
) {
  await query(
    `INSERT INTO internship.timing_permission_history (case_id, item_id, actor_id, actor_role, action, stage, comment)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [caseId, itemId, actorId, actorRole, action, stage, comment],
  );
}

function asItemRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** legacy UI گاهی فیلدهای تخصصی را فقط داخل permissionData می‌فرستد — قبل از ذخیره/فلو یکسان‌سازی می‌کنیم. */
function normalizeIncomingPermissionItem(raw: PermissionItem & { permissionData?: unknown }): PermissionItem {
  const pd = asItemRecord(raw.permissionData);
  const pick = (key: string): unknown => {
    const top = asItemRecord(raw)[key];
    if (top != null && top !== '') return top;
    const nested = pd[key];
    if (nested != null && nested !== '') return nested;
    return top;
  };
  const operationalPlan = {
    ...asItemRecord(pd.operationalPlan),
    ...asItemRecord(raw.operationalPlan),
  };
  return {
    ...raw,
    periodType: String(pick('periodType') || ''),
    locationScope: String(pick('locationScope') || ''),
    majorBranch: String(pick('majorBranch') || ''),
    grade: String(pick('grade') || ''),
    major: String(pick('major') || ''),
    courseHours: Number(pick('courseHours') ?? raw.courseHours ?? 0) || undefined,
    operationalPlan: Object.keys(operationalPlan).length ? operationalPlan : raw.operationalPlan,
  };
}

/** وضعیت کلی پرونده از روی وضعیت آیتم‌ها */
function deriveCaseStatus(items: PermissionItem[]): string {
  if (!items.length) return 'submitted';
  const allLocked = items.every((it) => it.isLocked);
  if (!allLocked) return 'in_progress';
  const anyApproved = items.some((it) => it.state === 'approved_final');
  return anyApproved ? 'approved' : 'rejected';
}

function permitNumberFor(caseId: string, itemId: string): string {
  return buildInternshipPermitNumber(caseId, itemId);
}

/** صندوق خروجی کارشناس — پرونده‌هایی که همین کاربر در همین مرحله روی آن‌ها تصمیم گرفته */
async function loadExpertOutboxCases(
  req: AuthenticatedRequest,
  reviewStage: InternshipReviewStageDto,
): Promise<CaseRow[]> {
  const userId = req.user!.id;
  const stageNum = reviewStage.stageNumber;
  const legacyStage = legacyStageKeyFromReviewStage(reviewStage);

  const histRes = await query<{ case_id: string; item_id: string | null }>(
    `SELECT DISTINCT ON (case_id, COALESCE(item_id, ''))
       case_id, item_id
     FROM internship.timing_permission_history
     WHERE actor_id = $1
       AND action IN ('approve', 'reject', 'return')
       AND stage = $2
     ORDER BY case_id, COALESCE(item_id, ''), created_at DESC`,
    [userId, stageNum],
  );

  const itemsByCase = new Map<string, Set<string>>();
  for (const row of histRes.rows) {
    const caseId = String(row.case_id || '').trim();
    const itemId = String(row.item_id || '').trim();
    if (!caseId || !itemId) continue;
    if (!itemsByCase.has(caseId)) itemsByCase.set(caseId, new Set());
    itemsByCase.get(caseId)!.add(itemId);
  }

  const data: CaseRow[] = [];
  for (const [caseId, itemIds] of itemsByCase) {
    const row = await loadCase(caseId);
    if (!row) continue;
    if (String(row.status || '').toLowerCase() === 'draft') continue;

    const allItems = Array.isArray(row.items) ? row.items : [];
    const candidateItems = allItems.filter((it) => itemIds.has(String(it.id)));
    if (!candidateItems.length) continue;

    const scopedItems: PermissionItem[] = [];
    for (const it of candidateItems) {
      const instanceId = it.flowInstanceId ? String(it.flowInstanceId) : undefined;
      const schoolPath = await resolveSchoolOrgPathForSubject(caseId, String(it.id), instanceId);
      if (!legacyStage) continue;
      const territory = assertExpertTerritoryAllowed(schoolPath, legacyStage, req);
      if (territory.ok) scopedItems.push(it);
    }
    if (scopedItems.length) data.push({ ...row, items: scopedItems });
  }

  return data.sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

async function loadExpertInboxCases(
  req: AuthenticatedRequest,
  reviewStage: InternshipReviewStageDto,
): Promise<CaseRow[]> {
  const legacyStage = legacyStageKeyFromReviewStage(reviewStage);
  if (!legacyStage) return [];
  const tasks = await filterInternshipTasksForExpertScope(
    req,
    legacyStage,
    await getTasksForReviewStage(req, reviewStage),
  );
  const itemsByCase = new Map<string, Set<string>>();
  for (const t of tasks) {
    const parsed = parseSubjectId(t.subjectId);
    if (!parsed) continue;
    if (!itemsByCase.has(parsed.caseId)) itemsByCase.set(parsed.caseId, new Set());
    itemsByCase.get(parsed.caseId)!.add(parsed.itemId);
  }

  const data: CaseRow[] = [];
  for (const [caseId, itemIds] of itemsByCase) {
    const row = await loadCase(caseId);
    if (!row) continue;
    const items = (Array.isArray(row.items) ? row.items : []).filter((it) =>
      itemIds.has(String(it.id)),
    );
    if (items.length) data.push({ ...row, items });
  }
  return data;
}

/**
 * GET /timing-permissions?scope=mine|kartabl|kartabl-outbox
 * - mine: پرونده‌های همین مدیر (آینهٔ محلی برای نمایش)
 * - kartabl: task‌های زندهٔ flow-runtime (صندوق ورودی)
 * - kartabl-outbox: تصمیم‌های ثبت‌شدهٔ همین کاربر در همین مرحله (از history)
 */
router.get('/', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const scope = String(req.query.scope || 'mine');
  const userId = req.user!.id;

  if (scope === 'kartabl' || scope === 'kartabl-outbox') {
    const reviewStage = await resolveExpertReviewStage(req);
    if (!reviewStage) return res.json({ ok: true, data: [] });

    const data = await attachSchoolOrgPaths(
      req,
      await enrichTimingCasesFromPermitRequests(
        scope === 'kartabl-outbox'
          ? await loadExpertOutboxCases(req, reviewStage)
          : await loadExpertInboxCases(req, reviewStage),
      ),
    );
    return res.json({ ok: true, data: serializeTimingCases(data) });
  }

  // مدیر چندمدرسه‌ای: در نقش مدرسه فقط پرونده‌های مدرسهٔ فعال
  // (نه همهٔ ردیف‌های manager_id). اولویت: tpc.school_org_path، سپس permit_requests؛
  // پیش‌نویس‌های قدیمی بدون path برای بازیابی همان manager دیده می‌شوند.
  let data: CaseRow[];
  if (isSchoolLevelStaffSession(req)) {
    const schoolOrgPath = activeSchoolOrgPath(req);
    if (schoolOrgPath && isSchoolOrgPath(schoolOrgPath)) {
      const scoped = await query<CaseRow>(
        `SELECT tpc.*
         FROM internship.timing_permission_cases tpc
         WHERE tpc.manager_id = $1
           AND (
             NULLIF(BTRIM(tpc.school_org_path), '') IS NOT NULL
               AND BTRIM(tpc.school_org_path) = $2
             OR EXISTS (
               SELECT 1
               FROM internship.permit_requests pr
               WHERE pr.case_id = tpc.id
                 AND COALESCE(
                   NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), ''),
                   NULLIF(BTRIM(pr.form_data->>'school_org_path'), ''),
                   ''
                 ) = $2
             )
             OR (
               LOWER(BTRIM(tpc.status)) = 'draft'
               AND NULLIF(BTRIM(COALESCE(tpc.school_org_path, '')), '') IS NULL
               AND NOT EXISTS (
                 SELECT 1 FROM internship.permit_requests pr WHERE pr.case_id = tpc.id
               )
             )
           )
         ORDER BY tpc.updated_at DESC`,
        [userId, schoolOrgPath],
      );
      data = await attachSchoolOrgPaths(
        req,
        await persistDirectIssueHealForCases(await enrichTimingCasesFromPermitRequests(scoped.rows)),
      );
      return res.json({ ok: true, data: serializeTimingCases(data) });
    }
  }

  const r = await query<CaseRow>(
    `SELECT * FROM internship.timing_permission_cases WHERE manager_id = $1 ORDER BY updated_at DESC`,
    [userId],
  );
  data = await attachSchoolOrgPaths(
    req,
    await persistDirectIssueHealForCases(await enrichTimingCasesFromPermitRequests(r.rows)),
  );
  return res.json({ ok: true, data: serializeTimingCases(data) });
}));

async function enrichCaseItemsWithPostCompletion(row: CaseRow): Promise<CaseRow> {
  const items = Array.isArray(row.items) ? row.items : [];
  if (!items.length) return row;
  const nextItems: PermissionItem[] = [];
  for (const it of items) {
    if (!isPermitItemTerminalSuccess(it)) {
      nextItems.push(it);
      continue;
    }
    try {
      const postCompletion = await getTimingPermitItemPostCompletionActions(row.id, it);
      nextItems.push({ ...it, postCompletion });
    } catch {
      nextItems.push(it);
    }
  }
  return { ...row, items: nextItems };
}

router.get('/:id', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const caseId = String(req.params.id || '').trim();
  const access = await assertTimingCaseViewAccess(req, caseId);
  if (!access.ok) return res.status(access.status).json({ ok: false, message: access.message });

  const row = await loadCase(caseId);
  if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
  const healed = await persistDirectIssueHealForCase(
    (await enrichTimingCasesFromPermitRequests([row]))[0]!,
  );
  const withPost = await enrichCaseItemsWithPostCompletion(healed);
  withPost.history = await loadCaseDomainHistory(caseId);
  return res.json({ ok: true, data: serializeTimingCase(withPost) });
}));

/**
 * POST /timing-permissions — upsert پرونده.
 * در حالت submit، به‌ازای هر آیتم یک instance از فلو در flow-runtime ساخته و
 * بخش مدیر هنرستان تا اولین مرحلهٔ کارشناسی هدایت می‌شود.
 */
router.post('/', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'timing_permission', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

  const b = req.body ?? {};
  const userId = req.user!.id;
  const submitMode = String(b.submitMode || 'draft');
  const isSubmit = submitMode === 'submit';

  if (isSubmit) {
    const avail = await assertFlowAvailability();
    if (!avail.ok) return res.status(avail.status).json({ ok: false, message: avail.message });
    const mgr = await assertSchoolManagerSubmitAllowed();
    if (!mgr.ok) return res.status(mgr.status).json({ ok: false, message: mgr.message });
  }

  const rawItems: PermissionItem[] = Array.isArray(b.items) ? b.items : [];
  // اطمینان از id پایدار برای هر آیتم (subjectId فلو به آن وابسته است)
  let items: PermissionItem[] = rawItems.map((it) => {
    const normalized = normalizeIncomingPermissionItem(it);
    return {
      ...normalized,
      id: normalized.id ? String(normalized.id) : randomUUID(),
      state: normalized.state || 'draft_stage_1',
      currentStage: normalized.currentStage ?? 1,
      isLocked: normalized.isLocked ?? false,
    };
  });

  if (!isSubmit) {
    items = sanitizeTimingPermissionDraftItems(items);
  } else {
    const submitValidation = validateTimingPermissionItemsForSubmit(items);
    if (!submitValidation.ok) {
      return res.status(409).json({ ok: false, message: submitValidation.message });
    }
    items = submitValidation.items;
  }

  const managerCtx = await resolveTimingPermissionManagerContext(req);

  // ۱) ذخیرهٔ اولیهٔ پرونده (تا caseId برای subjectId در دسترس باشد)
  let caseId: string;
  const requestedCaseId = isUuid(b.id) ? String(b.id) : '';
  if (requestedCaseId) {
    const existing = await loadCase(requestedCaseId);
    if (!existing) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
    if (existing.manager_id !== userId) {
      return res.status(403).json({ ok: false, message: 'اجازهٔ ویرایش این پرونده را ندارید' });
    }
    // حفظ flowInstanceId قبلی هر آیتم (برای resubmit پس از بازگردانی)
    const prevById = new Map((existing.items || []).map((it) => [String(it.id), it]));
    items = items.map((it) => {
      const prev = prevById.get(String(it.id));
      return prev?.flowInstanceId ? { ...it, flowInstanceId: prev.flowInstanceId } : it;
    });
    caseId = requestedCaseId;
    await query(
      `UPDATE internship.timing_permission_cases
       SET case_title=$2, case_description=$3, academic_year=$4, status=$5, flow_key=$6, items=$7::jsonb,
           manager_name=$8, school=$9, region=$10, province=$11, school_org_path=$12, updated_at=NOW()
       WHERE id=$1`,
      [
        caseId,
        String(b.caseTitle || ''),
        String(b.caseDescription || ''),
        String(b.academicYear || ''),
        isSubmit ? 'in_progress' : 'draft',
        isSubmit ? INTERNSHIP_FLOW_KEY : null,
        JSON.stringify(items),
        managerCtx.managerName,
        managerCtx.school,
        managerCtx.region,
        managerCtx.province,
        managerCtx.schoolOrgPath,
      ],
    );
  } else {
    const r = await query<CaseRow>(
      `INSERT INTO internship.timing_permission_cases
         (case_title, case_description, manager_id, manager_name, school, region, province, academic_year, status, flow_key, items, school_org_path)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
       RETURNING id`,
      [
        String(b.caseTitle || ''),
        String(b.caseDescription || ''),
        userId,
        managerCtx.managerName,
        managerCtx.school,
        managerCtx.region,
        managerCtx.province,
        String(b.academicYear || ''),
        isSubmit ? 'in_progress' : 'draft',
        isSubmit ? INTERNSHIP_FLOW_KEY : null,
        JSON.stringify(items),
        managerCtx.schoolOrgPath,
      ],
    );
    caseId = r.rows[0]!.id;
  }

  // ۲) در حالت پیش‌نویس همین‌جا تمام
  if (!isSubmit) {
    await recordHistory(caseId, null, userId, 'manager', 'draft', null, '');
    const row = await loadCase(caseId);
    return res.json({ ok: true, data: row ? serializeTimingCase(row) : row });
  }

  // ۳) ساخت/ادامهٔ instance فلو به‌ازای هر آیتم و هدایت بخش مدیر هنرستان
  const orgPath = expertOrgPathFromRequest(req);
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    const subjectId = subjectIdFor(caseId, item.id);

    let instanceId = item.flowInstanceId ? String(item.flowInstanceId) : undefined;
    if (!instanceId) {
      const started = await startInstance(req, {
        subjectId,
        orgId: orgPath || undefined,
        regionId: orgPath ? regionPathFromOrgPath(orgPath) ?? undefined : undefined,
        districtId: orgPath ? provincePathFromOrgPath(orgPath) ?? undefined : undefined,
        initialData: {
          ...item,
          caseId,
          itemId: item.id,
          managerId: userId,
          school: managerCtx.school,
          region: managerCtx.region,
          province: managerCtx.province,
        },
      });
      if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
        return res.status(503).json({
          ok: false,
          message: 'موتور گردش‌کار در دسترس نیست. لطفاً flow-runtime را بررسی کنید و دوباره تلاش کنید.',
        });
      }
      instanceId = started.instanceId || started.existingInstanceId;
    }
    if (!instanceId) {
      items[i] = { ...item, state: 'error_start_failed', isLocked: false };
      continue;
    }

    const view = await driveManagerSubmission(req, instanceId, item, { caseId, itemId: item.id });
    const catalog = await getInternshipFlowCatalog(req);
    const node = view?.instance.currentNode ?? 'permit_request';
    const status = view?.instance.status ?? 'ACTIVE';
    const ms = nodeToItemState(catalog, node, status);
    let next: PermissionItem = { ...item, ...ms, flowInstanceId: instanceId };
    const courseRoute = computeCourseRoute(item.periodType, item.locationScope);
    if (isDirectIssueRoute(item.periodType, item.locationScope)) {
      next = applyDirectIssueFinalization(next, { caseId });
    } else if (node === 'end_issued' && !next.permitNumber) {
      next.permitNumber = permitNumberFor(caseId, item.id);
      next.issuedAt = new Date().toISOString();
    }
    items[i] = next;

    // آینهٔ per-instance در DB بیزینس internship (هم‌تراز با parent_cases پیش‌ثبت‌نام)
    const ctxFormData = (view?.instance.runtimeContext as { formData?: Record<string, unknown> } | undefined)
      ?.formData;
    const formDataMirror: Record<string, unknown> = {
      ...(ctxFormData && typeof ctxFormData === 'object' ? ctxFormData : {}),
      ...item,
      caseId,
      itemId: item.id,
      caseTitle: String(b.caseTitle || ''),
      caseDescription: String(b.caseDescription || ''),
      managerName: managerCtx.managerName,
      managerId: userId,
      school: managerCtx.school,
      region: managerCtx.region,
      province: managerCtx.province,
      academicYear: String(b.academicYear || ''),
      periodType: String(item.periodType || ''),
      locationScope: String(item.locationScope || ''),
      courseRoute: computeCourseRoute(item.periodType, item.locationScope),
      schoolOrgPath: managerCtx.schoolOrgPath || String(orgPath || req.user?.role?.orgPath?.[0] || ''),
      schoolLocalId: '',
    };
    const schoolPath = String(formDataMirror.schoolOrgPath || '').trim();
    if (schoolPath) {
      const { fetchOrganLocalIdsByPaths, fetchOrganNamesByPaths } = await import('../lib/entityContactLookup.js');
      const localIds = await fetchOrganLocalIdsByPaths([schoolPath]);
      const names = await fetchOrganNamesByPaths([schoolPath]);
      formDataMirror.schoolLocalId = localIds.get(schoolPath) || '';
      if (!String(formDataMirror.school || '').trim()) {
        formDataMirror.school = names.get(schoolPath) || '';
      }
    }
    await upsertPermitRequest({
      instanceId,
      flowKey: INTERNSHIP_FLOW_KEY,
      flowVersion: FLOW_VERSION,
      subjectType: INTERNSHIP_SUBJECT_TYPE,
      subjectId,
      caseId,
      itemId: item.id,
      managerUserId: userId,
      school: managerCtx.school || String(formDataMirror.school || ''),
      region: managerCtx.region || String(formDataMirror.region || ''),
      province: managerCtx.province || String(formDataMirror.province || ''),
      periodType: String(item.periodType || formDataMirror.periodType || ''),
      locationScope: String(item.locationScope || formDataMirror.locationScope || ''),
      courseRoute,
      status: permitStatus(node, status, courseRoute),
      currentNode: node,
      formData: {
        ...formDataMirror,
        permitNumber: next.permitNumber || null,
        issuedAt: next.issuedAt || null,
      },
      submitted: true,
      trackingCode: next.permitNumber ? String(next.permitNumber) : null,
      issuedAt: next.issuedAt ? String(next.issuedAt) : null,
    });
    await recordPermitEvent({
      instanceId,
      eventType: 'SUBMIT',
      toNode: node,
      actorUserId: userId,
      actorRole: 'SCHOOL_MANAGER',
      meta: { caseId, itemId: item.id, courseRoute: computeCourseRoute(item.periodType, item.locationScope) },
    });
  }

  // ۴) ذخیرهٔ وضعیت نهایی آیتم‌ها + وضعیت پرونده
  const status = deriveCaseStatus(items);
  await query(
    `UPDATE internship.timing_permission_cases SET items=$2::jsonb, status=$3, updated_at=NOW() WHERE id=$1`,
    [caseId, JSON.stringify(items), status],
  );
  await recordHistory(caseId, null, userId, 'manager', 'submit', null, '');
  const row = await loadCase(caseId);
  return res.json({ ok: true, data: row ? serializeTimingCase(row) : row });
}));

router.delete('/:id', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'timing_permission', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

  const caseId = String(req.params.id || '').trim();
  const row = await loadCase(caseId);
  if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
  if (row.manager_id !== req.user!.id) {
    return res.status(403).json({ ok: false, message: 'اجازهٔ حذف این پرونده را ندارید' });
  }
  if (String(row.status || '').toLowerCase() !== 'draft') {
    return res.status(409).json({ ok: false, message: 'فقط پیش‌نویس‌ها قابل حذف هستند' });
  }
  const items = Array.isArray(row.items) ? row.items : [];
  if (items.some((it) => it.flowInstanceId)) {
    return res.status(409).json({ ok: false, message: 'این پرونده فرایند فعال دارد و قابل حذف نیست' });
  }

  await query(`DELETE FROM internship.timing_permission_history WHERE case_id = $1`, [caseId]);
  await query(`DELETE FROM internship.timing_permission_cases WHERE id = $1`, [caseId]);
  return res.json({ ok: true, data: { id: caseId } });
}));

router.post('/:id/cancel', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'timing_permission', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

  const row = await loadCase(req.params.id);
  if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
  if (row.manager_id !== req.user!.id) {
    return res.status(403).json({ ok: false, message: 'اجازهٔ لغو این پرونده را ندارید' });
  }

  const cancelGate = await assertTimingCaseCancelAllowed({
    caseId: String(req.params.id || '').trim(),
    items: Array.isArray(row.items) ? row.items : [],
    caseStatus: row.status,
  });
  if (!cancelGate.ok) {
    return res.status(409).json({ ok: false, message: cancelGate.message });
  }

  // لغو نمونه‌های فلو فعال هر آیتم
  for (const it of Array.isArray(row.items) ? row.items : []) {
    if (it.flowInstanceId) {
      try {
        await submitForm(req, String(it.flowInstanceId), { decision: 'CANCEL' });
      } catch {
        /* بهترین تلاش */
      }
    }
  }
  const r = await query<CaseRow>(
    `UPDATE internship.timing_permission_cases SET status='cancelled', updated_at=NOW() WHERE id=$1 RETURNING *`,
    [req.params.id],
  );
  await recordHistory(req.params.id, null, req.user!.id, 'manager', 'cancel', null, String(req.body?.reason || ''));
  return res.json({ ok: true, data: r.rows[0] });
}));

/** تصمیم کارشناس روی یک آیتم: approve | reject | return — از طریق flow-runtime */
async function handleDecision(
  req: AuthenticatedRequest,
  res: Response,
  decision: 'approve' | 'reject' | 'return',
) {
  const row = await loadCase(req.params.id);
  if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
  const catalog = await getInternshipFlowCatalog(req);
  const reviewStage = await resolveExpertReviewStage(req);
  if (!reviewStage) return res.status(403).json({ ok: false, message: 'نقش شما مجاز به تصمیم‌گیری نیست' });
  const legacyStage = legacyStageKeyFromReviewStage(reviewStage);
  if (!legacyStage) {
    return res.status(409).json({ ok: false, message: 'مرحلهٔ بررسی در catalog فلو تعریف نشده است' });
  }

  const items = Array.isArray(row.items) ? row.items : [];
  const idx = items.findIndex((it) => String(it.id) === String(req.params.itemId));
  if (idx < 0) return res.status(404).json({ ok: false, message: 'آیتم یافت نشد' });

  const item = items[idx]!;
  const instanceId = item.flowInstanceId ? String(item.flowInstanceId) : undefined;
  if (!instanceId) {
    return res.status(409).json({ ok: false, message: 'نمونهٔ فلو برای این آیتم یافت نشد' });
  }

  const view0 = await getInstance(req, instanceId);
  if (!view0) return res.status(404).json({ ok: false, message: 'نمونهٔ فلو یافت نشد' });
  if (view0.instance.currentNode !== reviewStage.nodeId) {
    return res.status(409).json({ ok: false, message: 'این آیتم در مرحلهٔ شما نیست' });
  }

  const schoolOrgPath = await resolveSchoolOrgPathForSubject(req.params.id, String(req.params.itemId), instanceId);
  const territory = assertExpertTerritoryAllowed(schoolOrgPath, legacyStage, req);
  if (!territory.ok) return res.status(territory.status).json({ ok: false, message: territory.message });

  const gate = await assertExpertDecisionAllowed(reviewStage, decision);
  if (!gate.ok) return res.status(gate.status).json({ ok: false, message: gate.message });

  const moduleGate = await assertTimingKartablWriteAccess(req, reviewStage);
  if (!moduleGate.ok) return res.status(moduleGate.status).json({ ok: false, message: moduleGate.message });

  const decisionMap = { approve: 'APPROVE', reject: 'REJECT', return: 'RETURN' } as const;
  const comment = String(req.body?.comment || '');
  const bodyFormData =
    req.body?.formData && typeof req.body.formData === 'object'
      ? (req.body.formData as Record<string, unknown>)
      : {};
  const textFromForm = [
    comment,
    bodyFormData.reviewNote,
    bodyFormData.provinceApprovalNote,
    bodyFormData.hqFinalNote,
    bodyFormData.rejectionReason,
    bodyFormData.returnReason,
    bodyFormData.comment,
  ]
    .map((v) => String(v ?? '').trim())
    .find(Boolean) || '';
  const formData = {
    ...bodyFormData,
    decision: decisionMap[decision],
    comment: textFromForm,
    reviewNote: bodyFormData.reviewNote ?? (legacyStage === 'region' ? textFromForm : ''),
    provinceApprovalNote:
      bodyFormData.provinceApprovalNote ?? (legacyStage === 'province' && decision === 'approve' ? textFromForm : ''),
    hqFinalNote: bodyFormData.hqFinalNote ?? (legacyStage === 'hq' && decision === 'approve' ? textFromForm : ''),
    rejectionReason: bodyFormData.rejectionReason ?? (decision === 'reject' ? textFromForm : ''),
    returnReason: bodyFormData.returnReason ?? (decision === 'return' ? textFromForm : ''),
  };
  const sr = await submitForm(req, instanceId, {
    decision: decisionMap[decision],
    comment: textFromForm,
    formData,
  });
  if (!sr.ok) {
    return res.status(502).json({ ok: false, message: sr.error || 'ثبت تصمیم در موتور گردش‌کار ناموفق بود' });
  }

  const view = await pump(req, instanceId);
  await ensureHumanTask(req, instanceId);
  const viewAfterEnsure = (await getInstance(req, instanceId)) ?? view;
  const node = viewAfterEnsure?.instance.currentNode ?? sr.currentNode ?? reviewStage.nodeId;
  const status = viewAfterEnsure?.instance.status ?? sr.status ?? 'ACTIVE';
  const ms = nodeToItemState(catalog, node, status);
  const next: PermissionItem = { ...item, ...ms, expertNote: textFromForm };
  if (node === 'end_issued' && !next.permitNumber) {
    next.permitNumber = permitNumberFor(req.params.id, item.id);
    next.issuedAt = new Date().toISOString();
  }
  items[idx] = next;

  // ثبت تصمیم روی آینهٔ per-instance در DB بیزینس internship (هم‌تراز با ستون‌های shahed_* پیش‌ثبت‌نام)
  await applyStageDecision({
    instanceId,
    stage: legacyStage,
    decision: decisionMap[decision],
    comment: textFromForm,
    reviewerUserId: req.user!.id,
    status: permitStatus(node, status),
    currentNode: node,
    trackingCode: next.permitNumber ? String(next.permitNumber) : null,
    issuedAt: next.issuedAt ? String(next.issuedAt) : null,
  });
  await recordPermitEvent({
    instanceId,
    eventType: `${legacyStage.toUpperCase()}_${decisionMap[decision]}`,
    toNode: node,
    actorUserId: req.user!.id,
    actorRole: flowActorRoleForReviewStage(catalog, reviewStage),
    comment: textFromForm,
    meta: { decision: decisionMap[decision] },
  });

  const caseStatus = deriveCaseStatus(items);
  const r = await query<CaseRow>(
    `UPDATE internship.timing_permission_cases SET items=$2::jsonb, status=$3, updated_at=NOW() WHERE id=$1 RETURNING *`,
    [req.params.id, JSON.stringify(items), caseStatus],
  );
  await recordHistory(
    req.params.id,
    String(req.params.itemId),
    req.user!.id,
    flowActorRoleForReviewStage(catalog, reviewStage),
    decision,
    Number(item.currentStage || 1),
    textFromForm,
  );
  return res.json({ ok: true, data: r.rows[0] });
}

router.post('/:id/items/:itemId/approve', (req, res) => handleDecision(req, res, 'approve'));
router.post('/:id/items/:itemId/reject', (req, res) => handleDecision(req, res, 'reject'));
router.post('/:id/items/:itemId/return', (req, res) => handleDecision(req, res, 'return'));

/** وضعیت دکمه‌های ویرایش/حذف پس از اتمام فرایند برای یک مجوز */
router.get(
  '/:id/items/:itemId/post-completion-actions',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const caseId = String(req.params.id || '').trim();
    const itemId = String(req.params.itemId || '').trim();
    const access = await assertTimingCaseViewAccess(req, caseId);
    if (!access.ok) return res.status(access.status).json({ ok: false, message: access.message });

    const row = await loadCase(caseId);
    if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
    const item = (Array.isArray(row.items) ? row.items : []).find((it) => String(it.id) === itemId);
    if (!item) return res.status(404).json({ ok: false, message: 'آیتم یافت نشد' });

    const actions = await getTimingPermitItemPostCompletionActions(caseId, item);
    return res.json({ ok: true, data: actions });
  }),
);

/** درخواست ویرایش پس از اتمام — باز کردن مجوز برای اصلاح و ارسال مجدد به کارتابل */
router.post(
  '/:id/items/:itemId/request-revision',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'timing_permission', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    const caseId = String(req.params.id || '').trim();
    const itemId = String(req.params.itemId || '').trim();
    const row = await loadCase(caseId);
    if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
    if (row.manager_id !== req.user!.id) {
      return res.status(403).json({ ok: false, message: 'اجازهٔ ویرایش این پرونده را ندارید' });
    }

    const items = Array.isArray(row.items) ? row.items : [];
    const item = items.find((it) => String(it.id) === itemId);
    if (!item) return res.status(404).json({ ok: false, message: 'آیتم یافت نشد' });

    const result = await requestTimingPermitItemRevision({
      caseId,
      item,
      items,
      actorUserId: req.user!.id,
      reason: req.body?.reason,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        message: result.message,
        code: result.code,
        data: result.actions ?? null,
      });
    }

    const fresh = await loadCase(caseId);
    let enriched = fresh
      ? await enrichCaseItemsWithPostCompletion(
          (await enrichTimingCasesFromPermitRequests([fresh]))[0]!,
        )
      : null;
    if (enriched) enriched.history = await loadCaseDomainHistory(caseId);
    return res.json({
      ok: true,
      message: result.message,
      data: {
        case: enriched ? serializeTimingCase(enriched) : null,
        itemId: result.itemId,
        actions: result.actions,
      },
    });
  }),
);

/** ابطال/حذف پس از اتمام — در صورت کلاس وابسته نیاز به confirmCascade=true */
router.post(
  '/:id/items/:itemId/revoke',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'timing_permission', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    const caseId = String(req.params.id || '').trim();
    const itemId = String(req.params.itemId || '').trim();
    const row = await loadCase(caseId);
    if (!row) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
    if (row.manager_id !== req.user!.id) {
      return res.status(403).json({ ok: false, message: 'اجازهٔ حذف این پرونده را ندارید' });
    }

    const items = Array.isArray(row.items) ? row.items : [];
    const item = items.find((it) => String(it.id) === itemId);
    if (!item) return res.status(404).json({ ok: false, message: 'آیتم یافت نشد' });

    const result = await revokeTimingPermitItem({
      caseId,
      item,
      items,
      actorUserId: req.user!.id,
      reason: req.body?.reason,
      confirmCascade: req.body?.confirmCascade,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        message: result.message,
        code: result.code,
        data: result.actions ?? null,
      });
    }

    const fresh = await loadCase(caseId);
    let enriched = fresh
      ? await enrichCaseItemsWithPostCompletion(
          (await enrichTimingCasesFromPermitRequests([fresh]))[0]!,
        )
      : null;
    if (enriched) enriched.history = await loadCaseDomainHistory(caseId);
    return res.json({
      ok: true,
      message: result.message,
      data: {
        case: enriched ? serializeTimingCase(enriched) : null,
        itemId: result.itemId,
        cascadedClassIds: result.cascadedClassIds,
        actions: result.actions,
      },
    });
  }),
);

export default router;
