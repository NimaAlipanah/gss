import {
  newId,
  audit,
  getKnowledge,
  insertKnowledge,
  listAllKnowledge,
  listKnowledgeByAuthor,
  searchPublishedKnowledge,
  updateKnowledgeFields,
  type KnowledgeRow,
} from "../lib/store";
import { assertTransition, type KnowledgeStatus } from "../lib/stateMachine";
import { pickLeastLoadedExpert } from "../lib/routing";
import { pickDto } from "../lib/dto";
import { startKnowledgeFlow, advanceKnowledgeFlow, type FlowIdentity } from "../integrations/flowRuntimeClient";
import {
  FLOW_KEY_V2,
  assertEngineAllowed,
  assertNotNeedsReconcile,
  configuredFlowEngine,
  startIdempotencyKey,
  workspaceIdForFlow,
} from "../lib/flowEngine";

export async function listMine(userId: string) {
  const rows = await listKnowledgeByAuthor(userId);
  return rows.map((k) => pickDto("author", k));
}

export async function listAll(roleHint = "knowledge_manager") {
  const rows = await listAllKnowledge();
  return rows.map((k) => pickDto(roleHint, k));
}

export async function searchPublished(q: string) {
  const rows = await searchPublishedKnowledge(q);
  return rows.map((k) => pickDto("reader", k));
}

export async function createDraft(userId: string, organPath: string, input: Partial<KnowledgeRow>) {
  const id = newId();
  const now = new Date().toISOString();
  const row: KnowledgeRow = {
    id,
    title: String(input.title || ""),
    summary: String(input.summary || ""),
    body: String(input.body || ""),
    type_id: (input.type_id as string) || null,
    area_id: (input.area_id as string) || null,
    branch_id: (input.branch_id as string) || null,
    status: "DRAFT",
    version: 1,
    expiry_date: null,
    final_score: null,
    created_by: userId,
    organ_path: organPath || "IR2O2",
    is_commercial: false,
    return_reason: null,
    correction_deadline_at: null,
    return_count: 0,
    flow_instance_id: null,
    flow_key: null,
    ops_reason: null,
    needs_reconcile: false,
    replacement_count: 0,
    round_snapshot_id: null,
    created_at: now,
    updated_at: now,
    search_text: `${input.title || ""} ${input.summary || ""} ${input.body || ""}`.toLowerCase(),
  };
  await insertKnowledge(row);
  await audit("knowledge.create", "knowledge", id, userId, null, row);
  return pickDto("author", row);
}

export async function updateDraft(userId: string, id: string, input: Partial<KnowledgeRow>) {
  const row = await getKnowledge(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.created_by !== userId) throw Object.assign(new Error("دسترسی ندارید"), { status: 403 });
  if (row.status !== "DRAFT" && row.status !== "RETURNED") {
    throw Object.assign(new Error("وضعیت غیرقابل ویرایش"), { status: 409 });
  }
  const updated = await updateKnowledgeFields(id, {
    title: input.title ?? row.title,
    summary: input.summary ?? row.summary,
    body: input.body ?? row.body,
    type_id: input.type_id ?? row.type_id,
    area_id: input.area_id ?? row.area_id,
    branch_id: input.branch_id ?? row.branch_id,
  });
  return pickDto("author", updated!);
}

export async function submit(
  userId: string,
  id: string,
  proposedBranch: boolean | undefined,
  identity: FlowIdentity
) {
  const row = await getKnowledge(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.created_by !== userId) throw Object.assign(new Error("دسترسی ندارید"), { status: 403 });
  assertNotNeedsReconcile(row);

  const engine = configuredFlowEngine();
  // New submits always v2 (hard cutover for new cases)
  if (engine !== "v2") {
    throw Object.assign(new Error("SUBMIT جدید فقط با KMS_FLOW_ENGINE=v2"), {
      status: 409,
      code: "ENGINE_V2_REQUIRED",
    });
  }
  if (row.flow_key) assertEngineAllowed(row, "v2");

  const to: KnowledgeStatus = proposedBranch ? "PENDING_BRANCH" : "UNDER_REVIEW";
  assertTransition(row.status, to);

  const intent = proposedBranch ? "SUBMIT_PROPOSED" : "SUBMIT_STANDARD";
  const idempotencyKey = startIdempotencyKey(id, intent);
  const flowIdentity: FlowIdentity = {
    ...identity,
    workspaceId: workspaceIdForFlow(identity.workspaceId),
  };

  const flow = await startKnowledgeFlow({
    knowledgeId: id,
    identity: flowIdentity,
    flowKey: FLOW_KEY_V2,
    idempotencyKey,
    initialData: {
      intent,
      proposed_branch: !!proposedBranch,
      organ_path: row.organ_path,
      title: row.title,
      expected_status: to,
    },
  });
  if (!flow.ok || !flow.instanceId) {
    throw Object.assign(new Error(flow.error || "اتصال به Flow Runtime برقرار نشد — SUBMIT ناموفق"), {
      status: flow.status || 503,
      code: "FLOW_START_FAILED",
    });
  }

  // Persist correlation immediately; domain status may arrive via knowledge-submitted callback.
  // Path A: never treat submit success without valid Instance (above). Mirror status after start
  // only as provisional if still DRAFT — callback is authoritative and idempotent.
  const updated = await updateKnowledgeFields(id, {
    flow_instance_id: flow.instanceId,
    flow_key: FLOW_KEY_V2,
    needs_reconcile: false,
    ...(row.status === "DRAFT" ? { status: to } : {}),
  });

  const expert = await pickLeastLoadedExpert(row.area_id || "default", row.organ_path);
  await audit("knowledge.submit", "knowledge", id, userId, "DRAFT", {
    to,
    expert,
    flowInstanceId: flow.instanceId,
    flowKey: FLOW_KEY_V2,
  });
  return {
    knowledge: pickDto("author", updated!),
    assignedExpert: expert,
    needsManager: !expert,
    flowInstanceId: flow.instanceId,
    flowKey: FLOW_KEY_V2,
  };
}

export async function resubmitCorrection(
  userId: string,
  id: string,
  identity: FlowIdentity
) {
  const row = await getKnowledge(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.created_by !== userId) throw Object.assign(new Error("دسترسی ندارید"), { status: 403 });
  assertNotNeedsReconcile(row);
  assertEngineAllowed(row, "v2");
  assertTransition(row.status, "RE_REVIEW");
  if (!row.flow_instance_id || row.flow_key !== FLOW_KEY_V2) {
    throw Object.assign(new Error("Instance v2 لازم است"), { status: 409, code: "NO_V2_INSTANCE" });
  }
  const adv = await advanceKnowledgeFlow({
    instanceId: row.flow_instance_id,
    identity: { ...identity, workspaceId: workspaceIdForFlow(identity.workspaceId) },
    decision: "RESUBMIT_CORRECTION",
    knowledgeId: id,
  });
  if (!adv.ok) {
    throw Object.assign(new Error(adv.error || "پیشروی Flow Runtime ناموفق"), {
      status: adv.status || 503,
    });
  }
  return { ok: true, flowInstanceId: row.flow_instance_id };
}

export async function getById(id: string, role: string) {
  const row = await getKnowledge(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  return pickDto(role, row);
}

/** Mirror-only transition — prefer Runtime path for domain decisions. */
export async function transition(
  id: string,
  to: KnowledgeStatus,
  userId: string,
  meta?: Record<string, unknown>
) {
  const row = await getKnowledge(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  assertTransition(row.status, to);
  const prev = row.status;
  const patch: Partial<KnowledgeRow> = { status: to };
  if (meta?.return_reason) patch.return_reason = String(meta.return_reason);
  if (meta?.final_score != null) patch.final_score = Number(meta.final_score);
  if (meta?.expiry_date != null) patch.expiry_date = String(meta.expiry_date);
  const updated = await updateKnowledgeFields(id, patch);
  await audit("knowledge.transition", "knowledge", id, userId, prev, to);
  return updated!;
}
