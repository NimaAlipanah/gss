/**
 * Path A internal flow callbacks — secret already verified by middleware.
 * Business gate on DB row + instance correlation; status derived server-side.
 */
import {
  audit,
  cancelActiveAssignments,
  claimIdempotencyKey,
  getAssignment,
  getKnowledge,
  insertAssignment,
  newId,
  updateAssignment,
  updateKnowledgeFields,
  type KnowledgeRow,
} from "../lib/store";
import { assertTransition, statusFromFlowEvent, type KnowledgeStatus } from "../lib/stateMachine";
import { FLOW_KEY_V2 } from "../lib/flowEngine";
import { effectiveSetting } from "../lib/settingsEngine";
import { pickLeastLoadedExpert } from "../lib/routing";
import { notifications } from "./miscService";

function stripAuthority(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (
      k === "status" ||
      k === "target_status" ||
      k === "to_status" ||
      k === "final_score" ||
      k.endsWith("_bypass") ||
      k.startsWith("_") ||
      k === "gateOk" ||
      k === "isLocked"
    ) {
      continue;
    }
    out[k] = v;
  }
  return out;
}

function hoursFromSetting(key: string, fallback: number): Promise<number> {
  return effectiveSetting(key).then((s) => {
    const n = Number(s.effective_value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  });
}

async function gateKnowledge(
  body: Record<string, unknown>
): Promise<{ row: KnowledgeRow; clean: Record<string, unknown> }> {
  const clean = stripAuthority(body);
  const kid = String(clean.knowledge_id || clean.knowledgeId || "").trim();
  if (!kid) {
    throw Object.assign(new Error("knowledge_id الزامی است — بدون اثر جانبی"), {
      status: 409,
      code: "CONFLICT",
    });
  }
  const row = await getKnowledge(kid);
  if (!row) {
    throw Object.assign(new Error("knowledge missing — no side-effect"), {
      status: 409,
      code: "CONFLICT",
    });
  }
  const instanceId = String(clean.instance_id || clean.instanceId || "").trim();
  if (instanceId && row.flow_instance_id && row.flow_instance_id !== instanceId) {
    throw Object.assign(new Error("instance correlation mismatch"), {
      status: 409,
      code: "INSTANCE_MISMATCH",
    });
  }
  return { row, clean };
}

async function applyStatus(
  row: KnowledgeRow,
  to: KnowledgeStatus | null,
  actor: string,
  meta?: Partial<KnowledgeRow>
): Promise<KnowledgeRow> {
  if (!to || to === row.status) {
    if (meta && Object.keys(meta).length) {
      return (await updateKnowledgeFields(row.id, meta)) || row;
    }
    return row;
  }
  assertTransition(row.status, to);
  const prev = row.status;
  const updated = await updateKnowledgeFields(row.id, { status: to, ...meta });
  await audit("knowledge.flow_callback", "knowledge", row.id, actor, prev, to);
  return updated!;
}

export async function handleFlowCallback(
  event: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const idem =
    String(body.idempotency_key || body.task_id || body.idempotencyKey || "").trim() ||
    `${event}:${body.knowledge_id || ""}:${body.assignment_id || ""}:${body.decision || body.event_type || ""}`;
  if (idem) {
    const claim = await claimIdempotencyKey(`kms:cb:${event}:${idem}`);
    if (claim === "exists") return { ok: true, idempotent: true, event };
  }

  const { row, clean } = await gateKnowledge(body);
  const actor = String(clean.actor_user_id || clean.userId || "system:flow");
  const derived = statusFromFlowEvent(event, clean, row.status);

  switch (event) {
    case "knowledge-submitted": {
      const patch: Partial<KnowledgeRow> = {};
      if (clean.instance_id || clean.instanceId) {
        patch.flow_instance_id = String(clean.instance_id || clean.instanceId);
      }
      if (!row.flow_key) patch.flow_key = FLOW_KEY_V2;
      const next = await applyStatus(row, derived, actor, patch);
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "branch-decided": {
      const next = await applyStatus(row, derived || "UNDER_REVIEW", actor);
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "round-entered": {
      const roundStatus = (derived || "UNDER_REVIEW") as KnowledgeStatus;
      const snapshotId = newId();
      const nExperts = Number((await effectiveSetting("kms.expertCount")).effective_value) || 5;
      const warn1h = await hoursFromSetting("kms.sla.warn1Hours", 24);
      const warn2h = await hoursFromSetting("kms.sla.warn2Hours", 48);
      const expireH = await hoursFromSetting("kms.sla.expireHours", 72);
      const now = Date.now();
      await cancelActiveAssignments(row.id);
      const seatCount = roundStatus === "RE_REVIEW" ? 1 : Math.max(1, nExperts);
      for (let i = 0; i < seatCount; i++) {
        const expert =
          roundStatus === "RE_REVIEW" && clean.returner_expert_id
            ? String(clean.returner_expert_id)
            : (await pickLeastLoadedExpert(row.area_id || "default", row.organ_path)) || null;
        await insertAssignment({
          knowledge_id: row.id,
          expert_id: expert,
          seat_index: i,
          status: "ACTIVE",
          due_at: new Date(now + expireH * 3600e3).toISOString(),
          warn1_at: new Date(now + warn1h * 3600e3).toISOString(),
          warn2_at: new Date(now + warn2h * 3600e3).toISOString(),
          round_snapshot_id: snapshotId,
        });
      }
      const next = await applyStatus(row, roundStatus, actor, {
        round_snapshot_id: snapshotId,
        ops_reason: null,
        replacement_count: roundStatus === "UNDER_REVIEW" ? row.replacement_count : row.replacement_count,
      });
      return {
        ok: true,
        event,
        knowledge_id: next.id,
        status: next.status,
        seats: seatCount,
        round_snapshot_id: snapshotId,
      };
    }
    case "review-decided": {
      const decision = String(clean.decision || clean.action || "").toUpperCase();
      const assignmentId = String(clean.assignment_id || "").trim();
      if (assignmentId) {
        const a = await getAssignment(assignmentId);
        if (a && a.knowledge_id === row.id && a.status === "ACTIVE") {
          await updateAssignment(assignmentId, { status: "DONE" });
        }
      }
      if (decision === "REJECT_FINAL" || decision === "RETURN" || decision === "PROPOSE_MERGE") {
        await cancelActiveAssignments(row.id);
      }
      const meta: Partial<KnowledgeRow> = {};
      if (decision === "RETURN") {
        meta.return_reason = clean.reason ? String(clean.reason) : row.return_reason;
        meta.return_count = row.return_count + 1;
        const days = Number((await effectiveSetting("kms.correctionDeadlineDays")).effective_value) || 7;
        meta.correction_deadline_at = new Date(Date.now() + days * 864e5).toISOString();
      }
      if (clean.final_score != null || clean.score != null) {
        // score is evidence; publish-applied sets authoritative final_score
      }
      const next = await applyStatus(row, derived, actor, meta);
      return { ok: true, event, knowledge_id: next.id, status: next.status, decision };
    }
    case "publish-applied": {
      const score = clean.median_score ?? clean.final_score ?? clean.score;
      await cancelActiveAssignments(row.id);
      const next = await applyStatus(row, "PUBLISHED", actor, {
        final_score: score != null ? Number(score) : row.final_score,
        ops_reason: null,
      });
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "merge-applied": {
      await cancelActiveAssignments(row.id);
      const next = await applyStatus(row, "MERGED", actor);
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "expert-replaced": {
      const assignmentId = String(clean.assignment_id || "").trim();
      if (assignmentId) {
        const a = await getAssignment(assignmentId);
        if (!a || a.knowledge_id !== row.id) {
          throw Object.assign(new Error("assignment gate failed"), { status: 409 });
        }
        if (a.status !== "ACTIVE" && a.status !== "EXPIRED") {
          return { ok: true, event, skipped: true, reason: "assignment_not_active" };
        }
        await updateAssignment(assignmentId, { status: "REPLACED" });
      }
      const maxReplace = Number((await effectiveSetting("kms.sla.maxAutoReplace")).effective_value) || 3;
      const nextCount = row.replacement_count + 1;
      if (nextCount > maxReplace) {
        throw Object.assign(new Error("replacement limit — use km-queue-opened"), { status: 409 });
      }
      const expireH = await hoursFromSetting("kms.sla.expireHours", 72);
      const warn1h = await hoursFromSetting("kms.sla.warn1Hours", 24);
      const warn2h = await hoursFromSetting("kms.sla.warn2Hours", 48);
      const now = Date.now();
      const expert = (await pickLeastLoadedExpert(row.area_id || "default", row.organ_path)) || null;
      await insertAssignment({
        knowledge_id: row.id,
        expert_id: expert,
        seat_index: Number(clean.seat_index) || 0,
        status: "ACTIVE",
        due_at: new Date(now + expireH * 3600e3).toISOString(),
        warn1_at: new Date(now + warn1h * 3600e3).toISOString(),
        warn2_at: new Date(now + warn2h * 3600e3).toISOString(),
        round_snapshot_id: row.round_snapshot_id,
      });
      const next = await updateKnowledgeFields(row.id, { replacement_count: nextCount });
      await audit("knowledge.expert_replaced", "knowledge", row.id, actor, row.replacement_count, nextCount);
      return {
        ok: true,
        event,
        knowledge_id: row.id,
        status: next?.status || row.status,
        replacement_count: nextCount,
      };
    }
    case "km-queue-opened": {
      await cancelActiveAssignments(row.id);
      const reason = String(clean.ops_reason || clean.reason || "EXPERT_REPLACEMENT_LIMIT_REACHED");
      const next = await updateKnowledgeFields(row.id, { ops_reason: reason });
      await audit("knowledge.km_queue", "knowledge", row.id, actor, null, reason);
      return { ok: true, event, knowledge_id: row.id, status: next?.status, ops_reason: reason };
    }
    case "km-expert-limit-decided": {
      const decision = String(clean.decision || clean.action || "").toUpperCase();
      if (decision === "HOLD") {
        return { ok: true, event, knowledge_id: row.id, status: row.status, decision: "HOLD" };
      }
      if (decision === "MANUAL_ASSIGN_ONE") {
        const expertId = String(clean.expert_id || "").trim() || null;
        const expireH = await hoursFromSetting("kms.sla.expireHours", 72);
        const warn1h = await hoursFromSetting("kms.sla.warn1Hours", 24);
        const warn2h = await hoursFromSetting("kms.sla.warn2Hours", 48);
        const now = Date.now();
        await insertAssignment({
          knowledge_id: row.id,
          expert_id: expertId,
          seat_index: 0,
          status: "ACTIVE",
          due_at: new Date(now + expireH * 3600e3).toISOString(),
          warn1_at: new Date(now + warn1h * 3600e3).toISOString(),
          warn2_at: new Date(now + warn2h * 3600e3).toISOString(),
          round_snapshot_id: row.round_snapshot_id,
        });
        const next = await updateKnowledgeFields(row.id, { ops_reason: null });
        return { ok: true, event, knowledge_id: row.id, status: next?.status, decision };
      }
      throw Object.assign(new Error("تصمیم مدیر نامعتبر"), { status: 409 });
    }
    case "correction-deadline": {
      const next = await applyStatus(row, "RETURN_DEADLINE_EXPIRED", actor);
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "majority-resolved": {
      const next = await applyStatus(row, derived, actor);
      return { ok: true, event, knowledge_id: next.id, status: next?.status || row.status };
    }
    case "sla-event": {
      // Job already emitted to Runtime; callback may ack notify only — never mutate knowledge.status
      const eventType = String(clean.event_type || clean.decision || "").toUpperCase();
      const assignmentId = String(clean.assignment_id || "").trim();
      if (assignmentId) {
        const a = await getAssignment(assignmentId);
        if (!a || a.knowledge_id !== row.id) {
          throw Object.assign(new Error("assignment gate failed"), { status: 409 });
        }
        if (a.status !== "ACTIVE") {
          return { ok: true, event, skipped: true, reason: "assignment_not_active" };
        }
        if (row.status !== "UNDER_REVIEW" && row.status !== "RE_REVIEW") {
          throw Object.assign(new Error("SLA فقط UNDER_REVIEW/RE_REVIEW"), { status: 409 });
        }
        if (eventType === "SLA_WARN_1" && !a.warn1_sent_at) {
          await updateAssignment(assignmentId, { warn1_sent_at: new Date().toISOString() });
          if (a.expert_id) {
            await notifications.enqueue(a.expert_id, "اخطار اول مهلت داوری", "internal");
          }
        } else if (eventType === "SLA_WARN_2" && !a.warn2_sent_at) {
          await updateAssignment(assignmentId, { warn2_sent_at: new Date().toISOString() });
          if (a.expert_id) {
            await notifications.enqueue(a.expert_id, "اخطار دوم مهلت داوری", "internal");
          }
        } else if (eventType === "SLA_EXPIRE") {
          await updateAssignment(assignmentId, { status: "EXPIRED" });
          // Runtime drives replace or km-queue; product does not auto-replace here
        }
      }
      return { ok: true, event, knowledge_id: row.id, status: row.status, event_type: eventType };
    }
    case "lifecycle-transition": {
      const lifeMeta: Partial<KnowledgeRow> = {};
      if (clean.new_expiry_date) lifeMeta.expiry_date = String(clean.new_expiry_date);
      const next = await applyStatus(row, derived, actor, lifeMeta);
      return { ok: true, event, knowledge_id: next.id, status: next.status };
    }
    case "content-report-decided": {
      const next = await applyStatus(row, derived, actor);
      return { ok: true, event, knowledge_id: next.id, status: next?.status || row.status };
    }
    case "comment-moderated":
    case "training-doc-status":
      return { ok: true, event, acknowledged: true };
    default:
      throw Object.assign(new Error(`unknown flow event: ${event}`), { status: 404 });
  }
}
