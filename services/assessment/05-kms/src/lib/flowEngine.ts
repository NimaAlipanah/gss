import type { KnowledgeRow } from "./store";

export const FLOW_KEY_V2 = "kms.knowledge.lifecycle.v2";
export const FLOW_KEYS_V1 = [
  "kms.knowledge.submit-review.v1",
  "kms.expert.review.v1",
  "kms.branch.review.v1",
  "kms.lifecycle.v1",
] as const;

/** Default cutover: new cases use v2 unless explicitly KMS_FLOW_ENGINE=v1. */
export function configuredFlowEngine(): "v1" | "v2" {
  const raw = String(process.env.KMS_FLOW_ENGINE || "v2").trim().toLowerCase();
  return raw === "v1" ? "v1" : "v2";
}

export function workspaceIdForFlow(identityWorkspace?: string): string {
  return (
    identityWorkspace ||
    process.env.KMS_FLOW_WORKSPACE_ID ||
    process.env.FLOW_WORKSPACE_ID ||
    "ministry-of-education"
  );
}

export function isV2Case(row: Pick<KnowledgeRow, "flow_key" | "flow_instance_id">): boolean {
  const key = String(row.flow_key || "");
  if (key === FLOW_KEY_V2 || key.endsWith(".v2")) return true;
  return false;
}

export function isV1Case(row: Pick<KnowledgeRow, "flow_key">): boolean {
  const key = String(row.flow_key || "");
  return (FLOW_KEYS_V1 as readonly string[]).includes(key) || /\.v1$/.test(key);
}

/**
 * HARD RULE: same knowledge_id must never be decided by both engines.
 * New submits always v2. Legacy v1 only when case already on v1 AND env allows v1.
 */
export function assertEngineAllowed(
  row: Pick<KnowledgeRow, "id" | "flow_key" | "flow_instance_id">,
  requested: "v1" | "v2"
): void {
  if (isV2Case(row) && requested === "v1") {
    throw Object.assign(
      new Error("این پرونده روی موتور v2 است — مسیر v1 مسدود است"),
      { status: 409, code: "DUAL_ENGINE_BLOCKED" }
    );
  }
  if (isV1Case(row) && requested === "v2") {
    throw Object.assign(
      new Error("این پرونده روی موتور v1 است — تصمیم v2 مسدود است تا cutover کنترل‌شده"),
      { status: 409, code: "DUAL_ENGINE_BLOCKED" }
    );
  }
  if (requested === "v1" && configuredFlowEngine() !== "v1") {
    throw Object.assign(
      new Error("موتور پیش‌فرض v2 است؛ مسیر v1 فقط با KMS_FLOW_ENGINE=v1"),
      { status: 409, code: "ENGINE_V1_DISABLED" }
    );
  }
}

export function assertNotNeedsReconcile(row: Pick<KnowledgeRow, "needs_reconcile">): void {
  if (row.needs_reconcile) {
    throw Object.assign(
      new Error("پرونده نیاز به reconcile دارد — تصمیم تا رفع اختلاف Runtime↔DB مسدود است"),
      { status: 409, code: "NEEDS_RECONCILE" }
    );
  }
}

export function startIdempotencyKey(knowledgeId: string, intent: string): string {
  return `kms:start:${FLOW_KEY_V2}:${knowledgeId}:${intent}`;
}
