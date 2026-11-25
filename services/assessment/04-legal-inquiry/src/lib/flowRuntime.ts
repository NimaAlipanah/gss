/**
 * اتصال سرویس استعلامات حقوقی به موتور گردش‌کار (flow-runtime).
 *
 * هر استعلام، یک instance از فلو lims.inquiry.lifecycle.v1 می‌سازد.
 * مسیر بررسی (کارشناس → مدیرکل → انتشار/بستن) کاملاً توسط flow-runtime از روی اسپک
 * منتشرشده در flow_orchestrator هدایت می‌شود؛ این ماژول صرفاً ارکستراسیون
 * (start/submit/advance) و آینهٔ وضعیت برای نمایش را انجام می‌دهد.
 *
 * نگاشت IAM→flow role از کاتالوگ منتشرشده خوانده می‌شود (flowSpecCatalog).
 * الگو: services/assessment/03-internship/src/lib/flowRuntime.ts
 */
import type { AuthUser } from "../common/request";
import { getLimsFlowCatalog, iamRoleToFlowRoleFromCatalog, LIMS_FLOW_KEY, LIMS_SUBJECT_TYPE } from "./flowSpecCatalog";

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || "http://127.0.0.1:4021").replace(/\/+$/, "");
const FLOW_BUSINESS = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/business`;

export {
  LIMS_FLOW_KEY,
  LIMS_SUBJECT_TYPE,
  getLimsFlowCatalog,
  iamRoleToFlowRoleFromCatalog,
  invalidateLimsFlowCatalogCache,
} from "./flowSpecCatalog";

const PASS_THROUGH_NODE_TYPES = new Set([
  "task.send",
  "task.router",
  "task.query",
  "task.rules",
  "task.compute",
  "task.parallel",
  "task.navigation",
]);

export interface FlowIdentity {
  userId: string;
  activeRole?: string | null;
  roles?: string[];
}

function resolveFlowRoleHeader(user: FlowIdentity, catalog: Awaited<ReturnType<typeof getLimsFlowCatalog>>): string | undefined {
  const fromActive = iamRoleToFlowRoleFromCatalog(catalog, user.activeRole);
  if (fromActive) return fromActive;
  return (user.roles ?? [])
    .map((r) => iamRoleToFlowRoleFromCatalog(catalog, r) ?? r)
    .filter(Boolean)
    .join(",");
}

async function flowCall<T = unknown>(
  user: FlowIdentity,
  method: string,
  path: string,
  body?: unknown,
  overrideRole?: string,
): Promise<{ ok: boolean; status: number; json: T }> {
  const catalog = await getLimsFlowCatalog();
  const url = `${FLOW_BUSINESS}${path.startsWith("/") ? path : `/${path}`}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  headers["X-User-Id"] = user.userId;
  const roles = overrideRole ?? resolveFlowRoleHeader(user, catalog);
  if (roles) headers["X-User-Roles"] = roles;
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
    });
    let json: unknown = {};
    try {
      json = await res.json();
    } catch {
      json = {};
    }
    return { ok: res.ok, status: res.status, json: json as T };
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : "اتصال به موتور گردش‌کار برقرار نشد";
    console.error("[flowRuntime] fetch failed:", url, err);
    return { ok: false, status: 503, json: { ok: false, error: message, code: "FLOW_RUNTIME_UNAVAILABLE" } as T };
  }
}

export function flowIdentityFrom(user: AuthUser, iamRoleSpecs?: string[]): FlowIdentity {
  return { userId: user.id, activeRole: iamRoleSpecs?.[0] ?? null, roles: iamRoleSpecs };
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

export async function startInquiryFlow(
  user: FlowIdentity,
  input: {
    subjectId: string;
    initialData: Record<string, unknown>;
    orgId?: string;
    province?: string;
    userRole?: string;
  },
): Promise<StartResult> {
  const { ok, status, json } = await flowCall<{
    ok?: boolean;
    data?: { instanceId?: string; currentNode?: string; status?: string; existingInstanceId?: string };
    existingInstanceId?: string;
    error?: string;
    code?: string;
  }>(
    user,
    "POST",
    `/flows/${encodeURIComponent(LIMS_FLOW_KEY)}/start`,
    {
      subjectType: LIMS_SUBJECT_TYPE,
      subjectId: input.subjectId,
      orgId: input.orgId,
      regionId: input.province,
      initialData: input.initialData,
      userId: user.userId,
      userRole: input.userRole,
    },
    input.userRole,
  );
  if (ok && (json as { ok?: boolean })?.ok) {
    const data = (json as { data?: { instanceId?: string; currentNode?: string; status?: string } }).data;
    return { ok: true, instanceId: data?.instanceId, currentNode: data?.currentNode, status: data?.status };
  }
  const j = json as { existingInstanceId?: string; error?: string; code?: string } | null;
  return {
    ok: false,
    existingInstanceId: j?.existingInstanceId || (j as { data?: { existingInstanceId?: string } } | null)?.data?.existingInstanceId,
    error: j?.error,
    code: j?.code,
  };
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

export async function getInstance(user: FlowIdentity, instanceId: string): Promise<InstanceView | null> {
  const { ok, status, json } = await flowCall<{ ok?: boolean; data?: Record<string, unknown> }>(
    user,
    "GET",
    `/instances/${encodeURIComponent(instanceId)}`,
  );
  if (!ok || !(json as { ok?: boolean; data?: unknown })?.ok) return null;
  const d = (json as { data: Record<string, unknown> }).data;
  return {
    instance: {
      id: String(d.id),
      currentNode: String(d.currentNode),
      status: String(d.status),
      subjectId: String(d.subjectId),
      runtimeContext: d.runtimeContext as Record<string, unknown> | undefined,
    },
    currentNodeInfo: (d.currentNodeInfo as InstanceView["currentNodeInfo"]) ?? null,
  };
}

export async function saveFlowDraft(
  user: FlowIdentity,
  instanceId: string,
  formData: Record<string, unknown>,
): Promise<{ ok: boolean; savedAt?: string; error?: string }> {
  const { ok, status, json } = await flowCall<{ ok?: boolean; data?: { savedAt?: string }; error?: string }>(
    user,
    "PUT",
    `/instances/${encodeURIComponent(instanceId)}/save-draft`,
    { formData, userId: user.userId },
  );
  if (ok && (json as { ok?: boolean })?.ok) {
    return { ok: true, savedAt: (json as { data?: { savedAt?: string } }).data?.savedAt };
  }
  return { ok: false, error: (json as { error?: string })?.error || `save-draft failed (${status})` };
}

export async function submitForm(
  user: FlowIdentity,
  instanceId: string,
  input: { formData?: Record<string, unknown>; decision?: string; comment?: string },
  overrideRole?: string,
): Promise<{ ok: boolean; currentNode?: string; status?: string; error?: string }> {
  const catalog = await getLimsFlowCatalog();
  const flowRole = overrideRole || iamRoleToFlowRoleFromCatalog(catalog, user.activeRole) || user.activeRole || undefined;
  const { ok, status, json } = await flowCall<{
    ok?: boolean;
    data?: { currentNode?: string; status?: string };
    error?: string;
  }>(
    user,
    "POST",
    `/instances/${encodeURIComponent(instanceId)}/submit-form`,
    {
      formData: input.formData ?? {},
      decision: input.decision,
      comment: input.comment,
      userId: user.userId,
      userRole: flowRole,
      skipValidation: true,
    },
    overrideRole,
  );
  if (ok && (json as { ok?: boolean })?.ok) {
    const data = (json as { data?: { currentNode?: string; status?: string } }).data;
    return { ok: true, currentNode: data?.currentNode, status: data?.status };
  }
  return { ok: false, error: (json as { error?: string })?.error || `submit-form failed (${status})` };
}

export async function advance(
  user: FlowIdentity,
  instanceId: string,
  input: { action?: string; payload?: Record<string, unknown>; comment?: string } = {},
): Promise<{ ok: boolean; newNode?: string; error?: string }> {
  const { ok, status, json } = await flowCall<{
    ok?: boolean;
    newNode?: string;
    data?: { newNode?: string };
    error?: string;
  }>(
    user,
    "POST",
    `/instances/${encodeURIComponent(instanceId)}/advance`,
    {
      action: input.action,
      payload: input.payload,
      comment: input.comment,
      actorUserId: user.userId,
      actorRole: user.activeRole ?? undefined,
    },
  );
  if (ok && (json as { ok?: boolean })?.ok) {
    return { ok: true, newNode: (json as { newNode?: string }).newNode ?? (json as { data?: { newNode?: string } }).data?.newNode };
  }
  return { ok: false, error: (json as { error?: string })?.error || `advance failed (${status})` };
}

export async function cancelFlowInstance(
  user: FlowIdentity,
  instanceId: string,
  input: { reason?: string } = {},
): Promise<{ ok: boolean; error?: string }> {
  const { ok, status, json } = await flowCall<{ ok?: boolean; error?: string }>(
    user,
    "POST",
    `/instances/${encodeURIComponent(instanceId)}/cancel`,
    { reason: input.reason, actorUserId: user.userId, actorRole: user.activeRole ?? undefined },
  );
  if (ok && (json as { ok?: boolean })?.ok) return { ok: true };
  return { ok: false, error: (json as { error?: string })?.error || `cancel failed (${status})` };
}

export async function ensureHumanTask(user: FlowIdentity, instanceId: string): Promise<{ ok: boolean; currentNode?: string; error?: string }> {
  const { ok, status, json } = await flowCall<{ ok?: boolean; data?: { currentNode?: string }; error?: string }>(
    user,
    "POST",
    `/instances/${encodeURIComponent(instanceId)}/ensure-human-task`,
    { actorUserId: user.userId, actorRole: user.activeRole ?? undefined },
  );
  if (ok && (json as { ok?: boolean })?.ok) {
    return { ok: true, currentNode: (json as { data?: { currentNode?: string } }).data?.currentNode };
  }
  return { ok: false, error: (json as { error?: string })?.error || `ensure-human-task failed (${status})` };
}

/** رد شدن از نودهای سیستمي تا رسیدن به نود انسانی یا نهایی — مثل pump کارورزی */
export async function pump(user: FlowIdentity, instanceId: string, maxSteps = 30): Promise<InstanceView | null> {
  let view = await getInstance(user, instanceId);
  for (let i = 0; i < maxSteps; i++) {
    if (!view) return null;
    if (view.instance.status !== "ACTIVE") return view;
    const type = view.currentNodeInfo?.type;
    if (!type || !PASS_THROUGH_NODE_TYPES.has(type)) return view;
    const r = await advance(user, instanceId, {});
    if (!r.ok) return view;
    view = await getInstance(user, instanceId);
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

export async function getTasksForFlowRole(
  user: FlowIdentity,
  flowRole: string,
): Promise<RuntimeTask[]> {
  const { ok, json } = await flowCall<{ ok?: boolean; data?: RuntimeTask[] }>(
    user,
    "GET",
    `/tasks/my-tasks?userRole=${encodeURIComponent(flowRole)}&flowKey=${encodeURIComponent(LIMS_FLOW_KEY)}`,
    undefined,
    flowRole,
  );
  if (!ok || !(json as { ok?: boolean })?.ok) return [];
  return (json as { data?: RuntimeTask[] }).data ?? [];
}

/** نمونهٔ فعال (یا آخرین) برای subject — بدون ستون mirror در DB محصول. */
export async function findInstanceIdBySubject(
  user: FlowIdentity,
  subjectId: string,
): Promise<string | null> {
  const { ok, json } = await flowCall<{
    ok?: boolean;
    data?: Array<{ id?: string; status?: string; flowKey?: string }>;
  }>(
    user,
    "GET",
    `/instances/by-subject/${encodeURIComponent(LIMS_SUBJECT_TYPE)}/${encodeURIComponent(subjectId)}?flowKey=${encodeURIComponent(LIMS_FLOW_KEY)}`,
  );
  if (!ok || !(json as { ok?: boolean })?.ok) return null;
  const rows = (json as { data?: Array<{ id?: string; status?: string }> }).data ?? [];
  const active = rows.find((row) => row.status === "ACTIVE" && row.id);
  if (active?.id) return String(active.id);
  const any = rows.find((row) => row.id);
  return any?.id ? String(any.id) : null;
}

export async function assertFlowRuntimeReachable(user: FlowIdentity): Promise<{ ok: true } | { ok: false; message: string }> {
  const catalog = await getLimsFlowCatalog().catch(() => null);
  if (!catalog) {
    return {
      ok: false,
      message: "موتور گردش‌کار در دسترس نیست یا فلو LIMS منتشر نشده. flow-runtime و seed را بررسی کنید.",
    };
  }
  void user;
  return { ok: true };
}
