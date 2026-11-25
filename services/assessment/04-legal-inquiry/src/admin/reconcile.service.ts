import { Injectable } from "@nestjs/common";
import { InquiryStatus } from "@prisma/client";
import { PrismaService } from "../common/prisma.service";
import { AuditService } from "../common/audit.service";
import { DomainError } from "../common/errors";
import { AuthUser, RequestMeta } from "../common/request";
import { advance, findInstanceIdBySubject, getInstance, pump } from "../lib/flowRuntime";
import { identityOf } from "../lib/inquiryFlowOrchestration";
import {
  assertReconcileHealAllowed,
  diagnoseInquiryFlowSync,
  planAcceptDesyncHeal,
  type DiagnoseResult,
  type HealPlan,
} from "../lib/inquiryFlowReconcile";
import { SettingsService } from "../settings/settings.service";

@Injectable()
export class ReconcileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async diagnose(user: AuthUser, inquiryId: string): Promise<DiagnoseResult> {
    const db = await this.prisma.inquiry.findUnique({
      where: { id: inquiryId },
      select: {
        id: true,
        trackingCode: true,
        status: true,
        assignedExpertId: true,
        rowVersion: true,
      },
    });
    if (!db) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");

    const identity = identityOf(user);
    const instanceId = await findInstanceIdBySubject(identity, inquiryId);
    let flow = null as DiagnoseResult["flow"];
    if (instanceId) {
      const view = await getInstance(identity, instanceId);
      if (view) {
        flow = {
          instanceId,
          currentNode: view.instance.currentNode,
          status: view.instance.status,
          runtimeContext: view.instance.runtimeContext,
        };
      } else {
        flow = { instanceId, currentNode: "", status: "UNKNOWN", runtimeContext: {} };
      }
    }
    return diagnoseInquiryFlowSync({ db, flow });
  }

  async heal(
    user: AuthUser,
    inquiryId: string,
    opts: { dryRun?: boolean },
    meta: RequestMeta,
  ): Promise<{ diagnose: DiagnoseResult; plan: HealPlan; applied: boolean; dryRun: boolean }> {
    assertReconcileHealAllowed();
    const diagnose = await this.diagnose(user, inquiryId);
    const proposed = diagnose.proposedAssigneeId;
    const expert = proposed
      ? await this.prisma.user.findUnique({
          where: { id: proposed },
          select: { id: true, active: true, role: true },
        })
      : null;
    const plan = planAcceptDesyncHeal(diagnose, expert);

    if (plan.action === "refuse") {
      throw new DomainError(plan.reason, 409, plan.code);
    }
    if (plan.action === "noop") {
      return { diagnose, plan, applied: false, dryRun: Boolean(opts.dryRun) };
    }

    if (opts.dryRun) {
      return { diagnose, plan, applied: false, dryRun: true };
    }

    if (plan.action === "set_published") {
      await this.applyPublishedHeal(user, inquiryId, diagnose, meta);
      if (plan.retryFlowAdvance && diagnose.flow?.instanceId) {
        const identity = identityOf(user);
        await advance(identity, diagnose.flow.instanceId, {}).catch(() => undefined);
        await pump(identity, diagnose.flow.instanceId).catch(() => undefined);
      }
      const after = await this.diagnose(user, inquiryId);
      return { diagnose: after, plan, applied: true, dryRun: false };
    }

    const settings = await this.settings.get();
    const windowMs = settings.draftingDays * 86_400_000;

    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ status: InquiryStatus; assignedExpertId: string | null; rowVersion: number }[]>`
        SELECT status, "assignedExpertId", "rowVersion" FROM inquiries WHERE id = ${inquiryId} FOR UPDATE
      `;
      if (!locked.length) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      if (locked[0].status !== "SUBMITTED") {
        throw new DomainError("وضعیت دامنه دیگر SUBMITTED نیست", 409, "STATUS");
      }
      if (locked[0].assignedExpertId && locked[0].assignedExpertId !== plan.assigneeId) {
        throw new DomainError("assignee در قفل تعارض دارد", 409, "ASSIGNEE_CONFLICT");
      }

      await tx.inquiry.update({
        where: { id: inquiryId },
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
          inquiryId,
          action: "RECONCILE_ACCEPT_HEAL",
          fromStatus: "SUBMITTED",
          toStatus: "IN_REVIEW",
          actorId: user.id,
          note: `assignee=${plan.assigneeId}; dryRun=false`,
        },
      });
      await this.audit.record(tx, {
        actionType: "RECONCILE_ACCEPT_HEAL",
        userId: user.id,
        prevStatus: "SUBMITTED",
        nextStatus: "IN_REVIEW",
        entity: "Inquiry",
        entityId: inquiryId,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: {
          assigneeId: plan.assigneeId,
          trackingCode: diagnose.db.trackingCode,
          flowInstanceId: diagnose.flow?.instanceId ?? null,
        },
      });
    });

    const after = await this.diagnose(user, inquiryId);
    return { diagnose: after, plan, applied: true, dryRun: false };
  }

  private async applyPublishedHeal(
    user: AuthUser,
    inquiryId: string,
    diagnose: DiagnoseResult,
    meta: RequestMeta,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ status: InquiryStatus; rowVersion: number }[]>`
        SELECT status, "rowVersion" FROM inquiries WHERE id = ${inquiryId} FOR UPDATE
      `;
      if (!locked.length) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      if (locked[0].status === "PUBLISHED") return;
      if (locked[0].status !== "APPROVED") {
        throw new DomainError("وضعیت دامنه دیگر APPROVED نیست", 409, "STATUS");
      }
      const row = await tx.inquiry.findUnique({ where: { id: inquiryId } });
      if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      const approved = await tx.responseVersion.findFirst({
        where: { inquiryId, approvalStatus: "APPROVED" },
        orderBy: { version: "desc" },
      });
      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
          publicTitle: row.publicTitle || row.title,
          publicQuestion: row.publicQuestion || row.description,
          rowVersion: { increment: 1 },
        },
      });
      if (approved) {
        await tx.responseVersion.update({ where: { id: approved.id }, data: { isLocked: true } });
      }
      await tx.workflowLog.create({
        data: {
          inquiryId,
          action: "RECONCILE_PUBLISH_HEAL",
          fromStatus: "APPROVED",
          toStatus: "PUBLISHED",
          actorId: user.id,
          note: `flowNode=${diagnose.flow?.currentNode ?? "?"}`,
        },
      });
      await this.audit.record(tx, {
        actionType: "RECONCILE_PUBLISH_HEAL",
        userId: user.id,
        prevStatus: "APPROVED",
        nextStatus: "PUBLISHED",
        entity: "Inquiry",
        entityId: inquiryId,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: {
          trackingCode: diagnose.db.trackingCode,
          flowInstanceId: diagnose.flow?.instanceId ?? null,
          flowNode: diagnose.flow?.currentNode ?? null,
        },
      });
    });
  }
}
