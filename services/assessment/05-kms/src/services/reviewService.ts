import { newId, audit, getKnowledge, insertReview } from "../lib/store";
import { toExpertReviewDto } from "../lib/dto";
import { pickLeastLoadedExpert } from "../lib/routing";
import { advanceKnowledgeFlow, type FlowIdentity } from "../integrations/flowRuntimeClient";
import { listKnowledgeByStatuses } from "../lib/store";
import {
  FLOW_KEY_V2,
  assertEngineAllowed,
  assertNotNeedsReconcile,
  isV1Case,
  isV2Case,
  workspaceIdForFlow,
} from "../lib/flowEngine";

export async function inbox(_expertId: string) {
  const rows = await listKnowledgeByStatuses(["UNDER_REVIEW", "RE_REVIEW"]);
  return rows.map((k) => toExpertReviewDto(k as unknown as Record<string, unknown>));
}

export async function managerInbox() {
  const rows = await listKnowledgeByStatuses(["UNDER_REVIEW", "RE_REVIEW"]);
  const out = [];
  for (const k of rows) {
    if (k.ops_reason) {
      out.push({
        id: k.id,
        title: k.title,
        status: k.status,
        reason: k.ops_reason,
      });
      continue;
    }
    const expert = await pickLeastLoadedExpert(k.area_id || "default", k.organ_path);
    if (!expert) out.push({ id: k.id, title: k.title, status: k.status, reason: "no_active_expert" });
  }
  return out;
}

/**
 * Path A: advance Runtime — do NOT locally publish/reject as SoT.
 * Mirror status arrives via review-decided / publish-applied callbacks.
 */
export async function decide(
  knowledgeId: string,
  expertId: string,
  body: { decision: string; score?: number; reason?: string; merge_target_id?: string; assignment_id?: string },
  identity: FlowIdentity
) {
  const row = await getKnowledge(knowledgeId);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.status !== "UNDER_REVIEW" && row.status !== "RE_REVIEW") {
    throw Object.assign(new Error("وضعیت مجاز برای داوری نیست"), { status: 409 });
  }
  assertNotNeedsReconcile(row);

  // Dual-engine hard block
  if (isV2Case(row) || row.flow_key === FLOW_KEY_V2) {
    assertEngineAllowed(row, "v2");
  } else if (isV1Case(row)) {
    throw Object.assign(new Error("پرونده v1 — تصمیم موازی v2/محلی مسدود؛ cutover کنترل‌شده لازم است"), {
      status: 409,
      code: "DUAL_ENGINE_BLOCKED",
    });
  } else {
    // no flow_key yet but under review — require v2 instance
    throw Object.assign(new Error("Instance Runtime لازم است — تصمیم محلی ممنوع"), {
      status: 409,
      code: "NO_RUNTIME_INSTANCE",
    });
  }

  if (!row.flow_instance_id) {
    throw Object.assign(new Error("flow_instance_id missing — fail-closed"), {
      status: 409,
      code: "NO_RUNTIME_INSTANCE",
    });
  }

  const decision = String(body.decision || "").toUpperCase();
  if (!["APPROVE", "REJECT_FINAL", "RETURN", "PROPOSE_MERGE"].includes(decision)) {
    throw Object.assign(new Error("تصمیم نامعتبر"), { status: 400 });
  }

  const id = newId();
  await insertReview({
    id,
    knowledge_id: knowledgeId,
    reviewer_id: expertId,
    decision,
    score: body.score,
    reason: body.reason,
  });

  const adv = await advanceKnowledgeFlow({
    instanceId: row.flow_instance_id,
    identity: { ...identity, workspaceId: workspaceIdForFlow(identity.workspaceId) },
    decision,
    knowledgeId,
    formData: {
      score: body.score,
      reason: body.reason,
      merge_target_id: body.merge_target_id,
      assignment_id: body.assignment_id,
    },
  });
  if (!adv.ok) {
    throw Object.assign(new Error(adv.error || "پیشروی Flow Runtime ناموفق — وضعیت دامنه تغییر نکرد"), {
      status: adv.status || 503,
      code: "FLOW_ADVANCE_FAILED",
    });
  }

  await audit("review.decide", "review", id, expertId, null, {
    decision,
    via: "runtime",
    flowInstanceId: row.flow_instance_id,
  });

  const fresh = await getKnowledge(knowledgeId);
  return {
    ok: true,
    knowledge_id: knowledgeId,
    status: fresh?.status,
    flowInstanceId: row.flow_instance_id,
    pending_callback: true,
  };
}
