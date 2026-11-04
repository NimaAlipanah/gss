/**
 * اتصال سرویس کارورزی/کارآموزی به موتور گردش‌کار (flow-runtime).
 *
 * هر «آیتم» مجوز در یک پرونده، یک instance از فلو internship.request.approval.v1 می‌سازد.
 * مسیر بررسی (منطقه/استان/ستاد) و صدور مجوز کاملاً توسط flow-runtime از روی اسپک
 * موجود در دیتابیس هدایت می‌شود؛ این سرویس صرفاً ارکستراسیون (start/submit/advance)
 * و آینهٔ وضعیت برای نمایش را انجام می‌دهد.
 *
 * مراحل کارتابل و نگاشت IAM→flow role از catalog منتشرشده (flowSpecCatalog) خوانده می‌شود.
 */
import '../loadEnv.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  INTERNSHIP_FLOW_KEY,
  INTERNSHIP_SUBJECT_TYPE,
  getInternshipFlowCatalog,
  iamRoleToFlowRoleFromCatalog,
  resolveReviewStage,
  type InternshipFlowCatalogDto,
  type InternshipReviewStageDto,
  type LegacyStageKey,
} from './flowSpecCatalog.js';

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://127.0.0.1:4021').replace(/\/+$/, '');
const FLOW_BUSINESS = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/business`;

export {
  INTERNSHIP_FLOW_KEY,
  INTERNSHIP_SUBJECT_TYPE,
  getInternshipFlowCatalog,
  resolveReviewStage,
  reviewStageFromFlowNode,
  reviewStageFromStageNumber,
  reviewStagesForActiveRole,
  activeRoleCanAccessReviewStage,
  flowActorRoleForReviewStage,
  legacyStageKeyFromReviewStage,
  nodeToItemState,
  invalidateInternshipFlowCatalogCache,
  type InternshipFlowCatalogDto,
  type InternshipReviewStageDto,
  type LegacyStageKey,
} from './flowSpecCatalog.js';

/** @deprecated از LegacyStageKey استفاده کنید — alias سازگاری */
export type StageRole = LegacyStageKey;

export function stageToFlowRole(
  catalog: InternshipFlowCatalogDto,
  stage: LegacyStageKey,
): string {
  const reviewStage = resolveReviewStage(catalog, stage);
  return reviewStage?.flowRole ?? stage.toUpperCase();
}

/**
 * فیلد مشتق برای نودهای task.router (موتور فقط شرط سادهٔ key == 'value' را پشتیبانی می‌کند):
 *  - تابستان + خارج هنرستان → no_permit (بدون کارتابل؛ صدور مستقیم مجوز)
 *  - تابستان + داخل هنرستان → no_hq (منطقه → استان → صدور)
 *  - ضمن سال (هر محل)      → full   (منطقه → استان → ستاد → صدور)
 */
export function computeCourseRoute(periodType: unknown, locationScope: unknown): string {
  const pt = String(periodType || '').trim();
  const ls = String(locationScope || '').trim();
  if (pt === 'summer' && ls === 'outside_school') return 'no_permit';
  if (pt === 'summer') return 'no_hq';
  return 'full';
}

const PASS_THROUGH_NODE_TYPES = new Set([
  'task.send',
  'task.router',
  'task.query',
  'task.rules',
  'task.compute',
  'task.parallel',
  'task.navigation',
]);

export function subjectIdFor(caseId: string, itemId: string): string {
  return `${caseId}::${itemId}`;
}

export function parseSubjectId(subjectId: string): { caseId: string; itemId: string } | null {
  const idx = subjectId.indexOf('::');
  if (idx < 0) return null;
  return { caseId: subjectId.slice(0, idx), itemId: subjectId.slice(idx + 2) };
}

function resolveFlowRoleHeader(
  req: AuthenticatedRequest,
  catalog: InternshipFlowCatalogDto,
  overrideRole?: string,
): string | undefined {
  if (overrideRole) return overrideRole;
  const fromActive = iamRoleToFlowRoleFromCatalog(catalog, req.user?.activeRole);
  if (fromActive) return fromActive;
  const headerRoles = String(req.headers['x-user-roles'] ?? '').trim();
  if (!headerRoles) {
    return req.user?.roles
      ?.map((r) => iamRoleToFlowRoleFromCatalog(catalog, r) ?? r)
      .filter(Boolean)
      .join(',');
  }
  return headerRoles
    .split(',')
    .map((r) => iamRoleToFlowRoleFromCatalog(catalog, r.trim()) ?? r.trim())
    .filter(Boolean)
    .join(',');
}

function baseHeaders(
  req: AuthenticatedRequest,
  catalog: InternshipFlowCatalogDto,
  overrideRole?: string,
): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = req.user?.id ?? (req.headers['x-user-id'] as string | undefined);
  if (uid != null && String(uid).trim() !== '') h['X-User-Id'] = String(uid).trim();
  const roles = resolveFlowRoleHeader(req, catalog, overrideRole);
  if (roles != null && String(roles).trim() !== '') h['X-User-Roles'] = String(roles).trim();
  const ws = req.headers['x-workspace-id'] as string | undefined;
  if (ws != null && String(ws).trim() !== '') h['X-Workspace-Id'] = String(ws).trim();
  return h;
}

interface FlowCallResult<T = unknown> {
  res: { ok: boolean; status: number };
  json: T;
}

async function flowCall<T = unknown>(
  req: AuthenticatedRequest,
  method: string,
  path: string,
  body?: unknown,
  overrideRole?: string,
): Promise<FlowCallResult<T>> {
  const catalog = await getInternshipFlowCatalog(req);
  const url = `${FLOW_BUSINESS}${path.startsWith('/') ? path : `/${path}`}`;
  try {
    const res = await fetch(url, {
      method,
      headers: baseHeaders(req, catalog, overrideRole),
      body: body != null ? JSON.stringify(body) : undefined,
    });
    let json: unknown = {};
    try {
      json = await res.json();
    } catch {
      json = {};
    }
    return { res: { ok: res.ok, status: res.status }, json: json as T };
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : 'اتصال به موتور گردش‌کار برقرار نشد';
    console.error('[flowRuntime] fetch failed:', url, err);
    return {
      res: { ok: false, status: 503 },
      json: { ok: false, error: message, code: 'FLOW_RUNTIME_UNAVAILABLE' } as T,
    };
  }
}

export interface StartResult {
  ok: boolean;
  instanceId?: string;
  existingInstanceId?: string;
  currentNode?: string;
  status?: string;
  error?: string;
  code?: string;
}

export async function startFlowInstance(
  req: AuthenticatedRequest,
  flowKey: string,
  subjectType: string,
  input: {
    subjectId: string;
    initialData: Record<string, unknown>;
    orgId?: string;
    regionId?: string;
    districtId?: string;
    userRole?: string;
  },
): Promise<StartResult> {
  const { res, json } = await flowCall<{
    ok?: boolean;
    data?: { instanceId?: string; currentNode?: string; status?: string; existingInstanceId?: string };
    existingInstanceId?: string;
    error?: string;
    code?: string;
  }>(
    req,
    'POST',
    `/flows/${encodeURIComponent(flowKey)}/start`,
    {
      subjectType,
      subjectId: input.subjectId,
      orgId: input.orgId,
      regionId: input.regionId,
      districtId: input.districtId,
      initialData: input.initialData,
      userId: req.user?.id,
      userRole: input.userRole ?? req.user?.activeRole ?? undefined,
    },
    input.userRole,
  );
  if (res.ok && json?.ok) {
    return {
      ok: true,
      instanceId: json.data?.instanceId,
      currentNode: json.data?.currentNode,
      status: json.data?.status,
    };
  }
  return {
    ok: false,
    existingInstanceId: json?.existingInstanceId || json?.data?.existingInstanceId,
    error: json?.error,
    code: json?.code,
  };
}

export async function startInstance(
  req: AuthenticatedRequest,
  input: {
    subjectId: string;
    initialData: Record<string, unknown>;
    orgId?: string;
    regionId?: string;
    districtId?: string;
  },
): Promise<StartResult> {
  return startFlowInstance(req, INTERNSHIP_FLOW_KEY, INTERNSHIP_SUBJECT_TYPE, input);
}

export interface InstanceView {
  instance: {
    id: string;
    currentNode: string;
    status: string;
    subjectId: string;
    runtimeContext?: Record<string, unknown>;
  };
  currentNodeInfo: { type: string; name?: string; formKey?: string; assignedRole?: string } | null;
}

export async function getInstance(req: AuthenticatedRequest, instanceId: string): Promise<InstanceView | null> {
  const { res, json } = await flowCall<{ ok?: boolean; data?: Record<string, unknown> }>(
    req,
    'GET',
    `/instances/${encodeURIComponent(instanceId)}`,
  );
  if (!res.ok || !json?.ok || !json.data) return null;
  const d = json.data;
  return {
    instance: {
      id: String(d.id),
      currentNode: String(d.currentNode),
      status: String(d.status),
      subjectId: String(d.subjectId),
      runtimeContext: d.runtimeContext as Record<string, unknown> | undefined,
    },
    currentNodeInfo: (d.currentNodeInfo as InstanceView['currentNodeInfo']) ?? null,
  };
}

export async function saveFlowDraft(
  req: AuthenticatedRequest,
  instanceId: string,
  formData: Record<string, unknown>,
): Promise<{ ok: boolean; savedAt?: string; error?: string }> {
  const { res, json } = await flowCall<{
    ok?: boolean;
    data?: { savedAt?: string };
    error?: string;
  }>(req, 'PUT', `/instances/${encodeURIComponent(instanceId)}/save-draft`, {
    formData,
    userId: req.user?.id,
  });
  if (res.ok && json?.ok) {
    return { ok: true, savedAt: json.data?.savedAt };
  }
  return { ok: false, error: json?.error || `save-draft failed (${res.status})` };
}

export async function submitForm(
  req: AuthenticatedRequest,
  instanceId: string,
  input: { formData?: Record<string, unknown>; decision?: string; comment?: string },
  overrideRole?: string,
): Promise<{ ok: boolean; currentNode?: string; status?: string; error?: string }> {
  const flowRole =
    overrideRole ||
    iamRoleToFlowRoleFromCatalog(await getInternshipFlowCatalog(req), req.user?.activeRole) ||
    req.user?.activeRole;
  const { res, json } = await flowCall<{
    ok?: boolean;
    data?: { currentNode?: string; status?: string };
    error?: string;
  }>(
    req,
    'POST',
    `/instances/${encodeURIComponent(instanceId)}/submit-form`,
    {
      formData: input.formData ?? {},
      decision: input.decision,
      comment: input.comment,
      userId: req.user?.id,
      userRole: flowRole ?? undefined,
      skipValidation: true,
    },
    overrideRole,
  );
  if (res.ok && json?.ok) {
    return { ok: true, currentNode: json.data?.currentNode, status: json.data?.status };
  }
  return { ok: false, error: json?.error || `submit-form failed (${res.status})` };
}

export async function advance(
  req: AuthenticatedRequest,
  instanceId: string,
  input: { action?: string; payload?: Record<string, unknown>; comment?: string } = {},
): Promise<{ ok: boolean; newNode?: string; error?: string }> {
  const { res, json } = await flowCall<{ ok?: boolean; newNode?: string; data?: { newNode?: string }; error?: string }>(
    req,
    'POST',
    `/instances/${encodeURIComponent(instanceId)}/advance`,
    {
      action: input.action,
      payload: input.payload,
      comment: input.comment,
      actorUserId: req.user?.id,
      actorRole: req.user?.activeRole ?? undefined,
    },
  );
  if (res.ok && json?.ok) return { ok: true, newNode: json.newNode ?? json.data?.newNode };
  return { ok: false, error: json?.error || `advance failed (${res.status})` };
}

export async function cancelFlowInstance(
  req: AuthenticatedRequest,
  instanceId: string,
  input: { reason?: string } = {},
): Promise<{ ok: boolean; error?: string }> {
  const { res, json } = await flowCall<{ ok?: boolean; error?: string }>(
    req,
    'POST',
    `/instances/${encodeURIComponent(instanceId)}/cancel`,
    {
      reason: input.reason,
      actorUserId: req.user?.id,
      actorRole: req.user?.activeRole ?? undefined,
    },
  );
  if (res.ok && json?.ok) return { ok: true };
  return { ok: false, error: json?.error || `cancel failed (${res.status})` };
}

export async function ensureHumanTask(
  req: AuthenticatedRequest,
  instanceId: string,
): Promise<{ ok: boolean; currentNode?: string; error?: string }> {
  const { res, json } = await flowCall<{ ok?: boolean; data?: { currentNode?: string }; error?: string }>(
    req,
    'POST',
    `/instances/${encodeURIComponent(instanceId)}/ensure-human-task`,
    {
      actorUserId: req.user?.id,
      actorRole: req.user?.activeRole ?? undefined,
    },
  );
  if (res.ok && json?.ok) {
    return { ok: true, currentNode: json.data?.currentNode };
  }
  return { ok: false, error: json?.error || `ensure-human-task failed (${res.status})` };
}

export async function pump(req: AuthenticatedRequest, instanceId: string, maxSteps = 30): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  for (let i = 0; i < maxSteps; i++) {
    if (!view) return null;
    if (view.instance.status !== 'ACTIVE') return view;
    const type = view.currentNodeInfo?.type;
    if (!type || !PASS_THROUGH_NODE_TYPES.has(type)) return view;
    const r = await advance(req, instanceId, {});
    if (!r.ok) return view;
    view = await getInstance(req, instanceId);
  }
  return view;
}

export interface RuntimeTask {
  id: string;
  instanceId: string;
  nodeId: string;
  subjectId: string;
  assignedRole: string | null;
  formKey?: string;
  formData?: Record<string, unknown>;
}

export async function getTasksForReviewStage(
  req: AuthenticatedRequest,
  reviewStage: InternshipReviewStageDto,
): Promise<RuntimeTask[]> {
  const flowRole = reviewStage.flowRole;
  const { res, json } = await flowCall<{ ok?: boolean; data?: RuntimeTask[] }>(
    req,
    'GET',
    `/tasks/my-tasks?userRole=${encodeURIComponent(flowRole)}&flowKey=${encodeURIComponent(INTERNSHIP_FLOW_KEY)}`,
    undefined,
    flowRole,
  );
  if (!res.ok || !json?.ok) return [];
  return json.data ?? [];
}

/** @deprecated — از getTasksForReviewStage استفاده کنید */
export async function getTasksForStage(
  req: AuthenticatedRequest,
  stage: LegacyStageKey,
): Promise<RuntimeTask[]> {
  const catalog = await getInternshipFlowCatalog(req);
  const reviewStage = resolveReviewStage(catalog, stage);
  if (!reviewStage) return [];
  return getTasksForReviewStage(req, reviewStage);
}

export function managerFormData(
  item: Record<string, unknown>,
  ctx: { caseId: string; itemId: string },
): Record<string, unknown> {
  return {
    ...item,
    caseId: ctx.caseId,
    itemId: ctx.itemId,
    courseRoute: computeCourseRoute(item.periodType, item.locationScope),
  };
}

export async function driveManagerSubmission(
  req: AuthenticatedRequest,
  instanceId: string,
  item: Record<string, unknown>,
  ctx: { caseId: string; itemId: string },
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;
  let node = view.instance.currentNode;

  if (node === 'course_type_select') {
    const r = await submitForm(req, instanceId, {
      decision: 'CONTINUE',
      formData: {
        periodType: item.periodType,
        locationScope: item.locationScope,
        courseRoute: computeCourseRoute(item.periodType, item.locationScope),
      },
    });
    if (!r.ok) return await getInstance(req, instanceId);
    view = await pump(req, instanceId);
    node = view?.instance.currentNode ?? node;
  }

  if (node === 'permit_request' || node === 'school_edit_after_return') {
    const decision = node === 'school_edit_after_return' ? 'RESUBMIT' : 'SUBMIT';
    const r = await submitForm(req, instanceId, {
      decision,
      formData: managerFormData(item, ctx),
    });
    if (!r.ok) return await getInstance(req, instanceId);
    view = await pump(req, instanceId);
  }

  await ensureHumanTask(req, instanceId);
  return (await getInstance(req, instanceId)) ?? view;
}
