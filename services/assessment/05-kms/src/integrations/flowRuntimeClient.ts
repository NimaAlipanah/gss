/**
 * HTTP client for Flow Runtime (:4021) — start/advance so Flow Monitor can track KMS processes.
 * Fail-closed: unreachable → 503. Path A: v2 lifecycle + idempotency_key on start.
 */

import { FLOW_KEY_V2, workspaceIdForFlow } from "../lib/flowEngine";

export type FlowIdentity = {
  userId: string;
  activeRole: string;
  roles?: string[];
  workspaceId: string;
};

export type FlowCallResult = {
  ok: boolean;
  status: number;
  instanceId?: string;
  currentNode?: string;
  error?: string;
  data?: unknown;
};

function baseUrl(): string {
  return (process.env.FLOW_RUNTIME_URL || "http://127.0.0.1:4021").replace(/\/+$/, "");
}

function headers(identity: FlowIdentity): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (identity.userId) h["X-User-Id"] = identity.userId;
  if (identity.activeRole) h["X-Active-Role"] = identity.activeRole;
  if (identity.roles?.length) h["X-User-Roles"] = identity.roles.join(",");
  const ws = workspaceIdForFlow(identity.workspaceId);
  if (ws) h["X-Workspace-Id"] = ws;
  return h;
}

async function flowFetch(
  method: string,
  path: string,
  identity: FlowIdentity,
  body?: unknown
): Promise<FlowCallResult> {
  const url = `${baseUrl()}/api/v1/flow-runtime/business${path.startsWith("/") ? path : `/${path}`}`;
  try {
    const res = await fetch(url, {
      method,
      headers: headers(identity),
      body: body != null ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: {
        instanceId?: string;
        instance?: { id?: string; currentNode?: string; status?: string };
        currentNode?: string;
      };
      instanceId?: string;
      existingInstanceId?: string;
      error?: string;
      message?: string;
      code?: string;
    };
    const instanceId =
      json.data?.instanceId ||
      json.data?.instance?.id ||
      json.instanceId ||
      json.existingInstanceId;
    const currentNode = json.data?.currentNode || json.data?.instance?.currentNode;
    // INSTANCE_EXISTS with existing id = idempotent success for Path A re-start
    const existsOk = res.status === 409 && !!json.existingInstanceId;
    return {
      ok: (res.ok && json.ok !== false) || existsOk,
      status: existsOk ? 200 : res.status,
      instanceId: instanceId || json.existingInstanceId,
      currentNode,
      data: json,
      error: json.error || json.message,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "flow-runtime unreachable";
    console.error("[flowRuntimeClient]", url, message);
    return { ok: false, status: 503, error: message };
  }
}

/**
 * Start (or ensure) a flow instance for a knowledge item.
 * businessKey / subjectId = knowledge UUID for Flow Monitor correlation.
 */
export async function startKnowledgeFlow(input: {
  knowledgeId: string;
  identity: FlowIdentity;
  flowKey?: string;
  idempotencyKey?: string;
  initialData?: Record<string, unknown>;
}): Promise<FlowCallResult> {
  const flowKey = input.flowKey || FLOW_KEY_V2;
  return flowFetch(
    "POST",
    `/flows/${encodeURIComponent(flowKey)}/start`,
    input.identity,
    {
      subjectType: "kms.knowledge",
      subjectId: input.knowledgeId,
      businessKey: input.knowledgeId,
      idempotency_key: input.idempotencyKey,
      initialData: {
        knowledgeId: input.knowledgeId,
        knowledge_id: input.knowledgeId,
        businessKey: input.knowledgeId,
        idempotency_key: input.idempotencyKey,
        ...(input.initialData || {}),
      },
      userId: input.identity.userId,
      userRole: input.identity.activeRole,
    }
  );
}

/** Advance an existing instance after a domain decision (review/branch/lifecycle/SLA). */
export async function advanceKnowledgeFlow(input: {
  instanceId: string;
  identity: FlowIdentity;
  decision: string;
  formData?: Record<string, unknown>;
  knowledgeId: string;
}): Promise<FlowCallResult> {
  return flowFetch(
    "POST",
    `/instances/${encodeURIComponent(input.instanceId)}/advance`,
    input.identity,
    {
      // Platform advance uses `action`; keep decision in payload for form/callbacks
      action: input.decision,
      decision: input.decision,
      payload: {
        knowledgeId: input.knowledgeId,
        knowledge_id: input.knowledgeId,
        businessKey: input.knowledgeId,
        decision: input.decision,
        ...(input.formData || {}),
      },
      formData: {
        knowledgeId: input.knowledgeId,
        businessKey: input.knowledgeId,
        decision: input.decision,
        ...(input.formData || {}),
      },
      actorUserId: input.identity.userId,
      actorRole: input.identity.activeRole,
    }
  );
}

/** Job → Runtime SLA event (no direct knowledge.status mutate). */
export async function emitSlaEvent(input: {
  instanceId: string;
  identity: FlowIdentity;
  knowledgeId: string;
  payload: {
    knowledge_id: string;
    assignment_id: string;
    expert_id: string;
    event_type: "SLA_WARN_1" | "SLA_WARN_2" | "SLA_EXPIRE";
    due_at: string;
    replacement_count: number;
    idempotency_key: string;
    round_snapshot_id?: string | null;
  };
}): Promise<FlowCallResult> {
  return advanceKnowledgeFlow({
    instanceId: input.instanceId,
    identity: input.identity,
    decision: input.payload.event_type,
    knowledgeId: input.knowledgeId,
    formData: { ...input.payload },
  });
}

export async function getFlowInstance(
  instanceId: string,
  identity: FlowIdentity
): Promise<FlowCallResult> {
  return flowFetch("GET", `/instances/${encodeURIComponent(instanceId)}`, identity);
}

export { FLOW_KEY_V2 };
