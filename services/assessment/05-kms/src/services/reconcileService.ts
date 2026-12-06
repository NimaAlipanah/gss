/**
 * Path A reconcile — Instance↔DB mirror. Fail-closed further decisions via needs_reconcile.
 */
import {
  getKnowledge,
  listKnowledgeByStatuses,
  listReconcileCandidates,
  updateKnowledgeFields,
  type KnowledgeRow,
} from "../lib/store";
import { getFlowInstance, type FlowIdentity } from "../integrations/flowRuntimeClient";
import { FLOW_KEY_V2, workspaceIdForFlow } from "../lib/flowEngine";

const systemIdentity = (): FlowIdentity => ({
  userId: "system:reconcile",
  activeRole: "apps.kms.roles.system_admin",
  workspaceId: workspaceIdForFlow(),
});

const STATUS_NODE: Record<string, string> = {
  DRAFT: "st.draft",
  PENDING_BRANCH: "st.pending_branch",
  UNDER_REVIEW: "st.under_review",
  RETURNED: "st.returned",
  RE_REVIEW: "st.re_review",
  REJECTED: "st.rejected",
  PENDING_MERGE: "st.pending_merge",
  MERGED: "st.merged",
  PUBLISHED: "st.published",
  EXPIRING: "st.expiring",
  REVIEWING: "st.reviewing",
  ARCHIVED: "st.archived",
  BLOCKED: "st.blocked",
  RETURN_DEADLINE_EXPIRED: "st.return_deadline_expired",
  AUTO_REJECTED: "st.auto_rejected",
  AUTO_BLOCKED_REPORTS: "st.auto_blocked_reports",
  COMMERCIAL_PENDING: "st.commercial_pending",
};

function nodeMatchesStatus(node: string | undefined, status: string): boolean {
  if (!node) return false;
  const expected = STATUS_NODE[status];
  if (!expected) return true;
  return node === expected || node.startsWith(expected);
}

async function markNeeds(row: KnowledgeRow, reason: string) {
  await updateKnowledgeFields(row.id, { needs_reconcile: true });
  return { id: row.id, action: "needs_reconcile", reason };
}

async function clearNeeds(row: KnowledgeRow) {
  if (!row.needs_reconcile) return { id: row.id, action: "ok" };
  await updateKnowledgeFields(row.id, { needs_reconcile: false });
  return { id: row.id, action: "cleared" };
}

export async function runReconcile(): Promise<{
  checked: number;
  repaired: number;
  flagged: number;
  items: Record<string, unknown>[];
}> {
  const items: Record<string, unknown>[] = [];
  let repaired = 0;
  let flagged = 0;

  const candidates = await listReconcileCandidates();
  const active = await listKnowledgeByStatuses([
    "PENDING_BRANCH",
    "UNDER_REVIEW",
    "RETURNED",
    "RE_REVIEW",
    "PENDING_MERGE",
    "EXPIRING",
    "REVIEWING",
    "RETURN_DEADLINE_EXPIRED",
    "PUBLISHED",
  ]);
  const map = new Map<string, KnowledgeRow>();
  for (const r of [...candidates, ...active]) map.set(r.id, r);

  for (const row of map.values()) {
    if (!row.flow_instance_id) {
      if (row.status !== "DRAFT") {
        items.push(await markNeeds(row, "missing_instance"));
        flagged++;
      }
      continue;
    }
    if (row.flow_key && row.flow_key !== FLOW_KEY_V2 && !row.flow_key.endsWith(".v1")) {
      // unknown key — flag
      items.push(await markNeeds(row, "unknown_flow_key"));
      flagged++;
      continue;
    }
    const view = await getFlowInstance(row.flow_instance_id, systemIdentity());
    if (!view.ok || !view.instanceId) {
      items.push(await markNeeds(row, "runtime_unreachable_or_missing"));
      flagged++;
      continue;
    }
    const data = view.data as {
      data?: { currentNode?: string; status?: string; id?: string };
      currentNode?: string;
    };
    const node = data?.data?.currentNode || view.currentNode || data?.currentNode;
    if (!nodeMatchesStatus(node, row.status)) {
      // Do not silently overwrite domain status from Runtime node without callback —
      // mark for operator / fail-closed decisions.
      items.push(await markNeeds(row, `status_mismatch:${row.status}≠${node}`));
      flagged++;
      continue;
    }
    // Instance present + node aligned
    if (!row.flow_key) {
      await updateKnowledgeFields(row.id, { flow_key: FLOW_KEY_V2, needs_reconcile: false });
      repaired++;
      items.push({ id: row.id, action: "set_flow_key" });
    } else {
      const cleared = await clearNeeds(row);
      if (cleared.action === "cleared") repaired++;
      items.push(cleared);
    }
  }

  return { checked: map.size, repaired, flagged, items };
}

export async function assertCaseReadyForDecision(knowledgeId: string): Promise<KnowledgeRow> {
  const row = await getKnowledge(knowledgeId);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.needs_reconcile) {
    throw Object.assign(new Error("needs_reconcile"), { status: 409, code: "NEEDS_RECONCILE" });
  }
  if (!row.flow_instance_id) {
    throw Object.assign(new Error("no instance"), { status: 409, code: "NO_RUNTIME_INSTANCE" });
  }
  return row;
}
