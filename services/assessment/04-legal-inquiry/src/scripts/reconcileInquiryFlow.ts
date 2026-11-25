/**
 * Runbook — DB↔Flow reconcile (ops, not hot-path).
 *
 * Diagnose:
 *   npx tsx src/scripts/reconcileInquiryFlow.ts --id cmwvr5y3z00931assawx6y6n1
 *   npx tsx src/scripts/reconcileInquiryFlow.ts --tracking INQ-1405-000618
 *
 * Dry-run heal plan:
 *   npx tsx src/scripts/reconcileInquiryFlow.ts --tracking INQ-1405-000618 --heal --dry-run
 *
 * Apply (non-prod, or prod with LIMS_RECONCILE_HEAL=1):
 *   npx tsx src/scripts/reconcileInquiryFlow.ts --tracking INQ-1405-000618 --heal --apply
 *
 * Prefer HTTP when API is up:
 *   GET  /api/admin/reconcile/inquiries/:id
 *   POST /api/admin/reconcile/inquiries/:id  { "apply": true, "dryRun": false }
 */
import "../config";
import { PrismaClient } from "@prisma/client";
import {
  assertReconcileHealAllowed,
  diagnoseInquiryFlowSync,
  planAcceptDesyncHeal,
} from "../lib/inquiryFlowReconcile";
import { findInstanceIdBySubject, getInstance, type FlowIdentity } from "../lib/flowRuntime";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  if (i < 0) return undefined;
  return process.argv[i + 1];
}

function has(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const tracking = arg("--tracking");
    let id = arg("--id");
    if (!id && tracking) {
      const row = await prisma.inquiry.findFirst({ where: { trackingCode: tracking }, select: { id: true } });
      if (!row) throw new Error(`tracking not found: ${tracking}`);
      id = row.id;
    }
    if (!id) throw new Error("pass --id <inquiryId> or --tracking <code>");

    const db = await prisma.inquiry.findUnique({
      where: { id },
      select: { id: true, trackingCode: true, status: true, assignedExpertId: true, rowVersion: true },
    });
    if (!db) throw new Error("inquiry not found");

    const identity: FlowIdentity = {
      userId: process.env.LIMS_RECONCILE_ACTOR || "user_admin",
      activeRole: "ADMIN",
      roles: ["ADMIN"],
    };
    const instanceId = await findInstanceIdBySubject(identity, id);
    let flow = null;
    if (instanceId) {
      const view = await getInstance(identity, instanceId);
      flow = view
        ? {
            instanceId,
            currentNode: view.instance.currentNode,
            status: view.instance.status,
            runtimeContext: view.instance.runtimeContext,
          }
        : { instanceId, currentNode: "", status: "UNKNOWN" as const, runtimeContext: {} };
    }

    const diagnose = diagnoseInquiryFlowSync({ db, flow });
    console.log(JSON.stringify({ diagnose }, null, 2));

    if (!has("--heal")) return;

    assertReconcileHealAllowed();
    const proposed = diagnose.proposedAssigneeId;
    const expert = proposed
      ? await prisma.user.findUnique({ where: { id: proposed }, select: { id: true, active: true, role: true } })
      : null;
    const plan = planAcceptDesyncHeal(diagnose, expert);
    console.log(JSON.stringify({ plan }, null, 2));

    if (has("--dry-run") || !has("--apply")) {
      console.log("dry-run only — no DB write");
      return;
    }
    if (plan.action !== "set_in_review_assignee") {
      console.log("nothing to apply");
      return;
    }

    const windowMs = 5 * 86_400_000;

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id },
        data: {
          status: "IN_REVIEW",
          assignedExpertId: plan.assigneeId,
          rowVersion: { increment: 1 },
          stepStartedAt: new Date(),
          stepDueAt: new Date(Date.now() + windowMs),
          remindersSent: 0,
        },
      });
      await tx.workflowLog.create({
        data: {
          inquiryId: id!,
          action: "RECONCILE_ACCEPT_HEAL",
          fromStatus: "SUBMITTED",
          toStatus: "IN_REVIEW",
          actorId: identity.userId,
          note: `script; assignee=${plan.assigneeId}`,
        },
      });
    });
    console.log("applied ACCEPT heal");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
