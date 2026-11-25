import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InquiryStatus } from "@prisma/client";
import { transition, type Role } from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { AuditService } from "../common/audit.service";
import { NotificationService } from "../notification/notification.service";
import { InquiryService } from "../inquiry/inquiry.service";
import type { AuthUser } from "../common/request";
import { advanceLifecycleDecision } from "../lib/inquiryFlowOrchestration";
import { runSlaExpireAligned } from "../lib/slaExpireOrchestration";

const OPEN = ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"] as InquiryStatus[];

@Injectable()
export class SlaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SlaService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
    private readonly inquiries: InquiryService,
  ) {}

  onModuleInit(): void {
    if (process.env.DISABLE_SCHEDULER === "true") return;
    const every = Number(process.env.SLA_INTERVAL_MS ?? 60_000);
    this.timer = setInterval(() => {
      this.tick().catch((error) => this.logger.error(error));
    }, every);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<{ expired: number; reminded: number }> {
    const expired = await this.expire(now);
    const reminded = await this.remind(now);
    await this.inquiries.dispatchPargar();
    return { expired, reminded };
  }

  private async expire(now: Date): Promise<number> {
    const settings = await this.settings.get();
    const cutoff = new Date(now.getTime() - settings.totalDays * 86_400_000);
    const rows = await this.prisma.inquiry.findMany({
      where: { status: { in: OPEN }, createdAt: { lt: cutoff } },
      take: 50,
      select: {
        id: true,
        status: true,
        trackingCode: true,
        province: true,
        source: true,
        title: true,
      },
    });
    const system = await this.prisma.user.findUnique({ where: { username: "system" } });
    if (!system) {
      this.logger.error("SLA expire skipped: system user missing");
      return 0;
    }
    const systemAuth: AuthUser = {
      id: system.id,
      username: system.username,
      fullName: system.fullName,
      role: system.role as Role,
      scope: system.scope as AuthUser["scope"],
      province: system.province,
      sessionId: "sla-scheduler",
    };
    const directors = await this.prisma.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
    let count = 0;
    for (const candidate of rows) {
      const outcome = await runSlaExpireAligned({
        user: systemAuth,
        inquiry: {
          id: candidate.id,
          trackingCode: candidate.trackingCode,
          province: candidate.province,
          source: candidate.source,
          title: candidate.title,
          status: candidate.status,
        },
        stillOpen: async () => {
          const row = await this.prisma.inquiry.findUnique({
            where: { id: candidate.id },
            select: { status: true, createdAt: true },
          });
          return Boolean(row && OPEN.includes(row.status) && row.createdAt < cutoff);
        },
        advanceExpire: (user, inquiry, flowRole) =>
          advanceLifecycleDecision(user, inquiry, "EXPIRE", {}, "SLA total expiry", {
            flowRoleOverride: flowRole,
          }),
        mutateExpired: () =>
          this.mutateExpiredDomain({
            inquiryId: candidate.id,
            cutoff,
            now,
            systemId: system.id,
            directorIds: directors.map((d) => d.id),
          }),
        onFlowFailed: async (error) => {
          const message = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `SLA EXPIRE flow sync failed inquiry=${candidate.id} tracking=${candidate.trackingCode}: ${message}. DB left OPEN for retry.`,
          );
          await this.prisma.workflowLog
            .create({
              data: {
                inquiryId: candidate.id,
                action: "FLOW_EXPIRE_SYNC_FAIL",
                fromStatus: candidate.status,
                toStatus: candidate.status,
                actorId: system.id,
                note: message.slice(0, 500),
              },
            })
            .catch(() => undefined);
          await this.prisma.errorLog
            .create({
              data: {
                source: "sla-expire",
                message: `FLOW_EXPIRE_SYNC_FAIL ${candidate.trackingCode}`,
                detail: message.slice(0, 2000),
              },
            })
            .catch(() => undefined);
        },
      });
      if (outcome === "expired") count += 1;
    }
    return count;
  }

  /** Domain EXPIRED after successful/idempotent flow EXPIRE. FOR UPDATE — no half-update if no longer OPEN. */
  private async mutateExpiredDomain(input: {
    inquiryId: string;
    cutoff: Date;
    now: Date;
    systemId: string;
    directorIds: string[];
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        {
          status: InquiryStatus;
          createdAt: Date;
          assignedExpertId: string | null;
          submitterId: string;
          trackingCode: string;
        }[]
      >`
          SELECT status, "createdAt", "assignedExpertId", "submitterId", "trackingCode"
          FROM inquiries WHERE id = ${input.inquiryId} FOR UPDATE
        `;
      const row = locked[0];
      if (!row || !OPEN.includes(row.status) || row.createdAt >= input.cutoff) return false;
      const result = transition(row.status, { type: "EXPIRE" }, "SYSTEM");
      if (!result.ok) return false;
      const stage = row.status === "PENDING_APPROVAL" ? "DG" : "EXPERT";
      await tx.inquiry.update({
        where: { id: input.inquiryId },
        data: { status: "EXPIRED", closedAt: input.now, expiredStage: stage, rowVersion: { increment: 1 } },
      });
      await tx.workflowLog.create({
        data: {
          inquiryId: input.inquiryId,
          action: "EXPIRE",
          fromStatus: row.status,
          toStatus: "EXPIRED",
          actorId: input.systemId,
          note: stage,
        },
      });
      await this.audit.record(tx, {
        actionType: "EXPIRE",
        userId: input.systemId,
        prevStatus: row.status,
        nextStatus: "EXPIRED",
        entity: "Inquiry",
        entityId: input.inquiryId,
        payload: { trackingCode: row.trackingCode, expiredStage: stage },
      });
      await this.notifications.fanout(tx, {
        recipientIds: [row.submitterId, row.assignedExpertId, ...input.directorIds].filter(
          (id): id is string => !!id,
        ),
        eventCode: "INQUIRY_EXPIRED",
        title: "انقضای مهلت استعلام",
        body: `مهلت رسیدگی به استعلام ${row.trackingCode} در مرحله ${stage === "DG" ? "مدیرکل" : "کارشناس"} پایان یافت.`,
        inquiryId: input.inquiryId,
      });
      return true;
    });
  }

  private async remind(now: Date): Promise<number> {
    const settings = await this.settings.get();
    const due = await this.prisma.inquiry.findMany({
      where: { status: { in: OPEN }, stepDueAt: { lt: now }, remindersSent: { lt: settings.maxReminders } },
      take: 50,
      select: { id: true },
    });
    const directors = await this.prisma.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
    let count = 0;
    for (const candidate of due) {
      const changed = await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ status: InquiryStatus; stepDueAt: Date | null; remindersSent: number; assignedExpertId: string | null; province: string; trackingCode: string; slaBreachedAt: Date | null }[]>`
          SELECT status, "stepDueAt", "remindersSent", "assignedExpertId", province, "trackingCode", "slaBreachedAt" FROM inquiries WHERE id = ${candidate.id} FOR UPDATE
        `;
        const row = locked[0];
        if (!row || !OPEN.includes(row.status) || !row.stepDueAt || row.remindersSent >= settings.maxReminders) return false;
        const cadenceH = row.status === "PENDING_APPROVAL" ? settings.dgReminderHours : settings.expertReminderHours;
        const slot = new Date(row.stepDueAt.getTime() + row.remindersSent * cadenceH * 3600_000);
        if (now < slot) return false;
        const nextCount = row.remindersSent + 1;
        let recipients: string[] = [];
        if (row.assignedExpertId && row.status !== "PENDING_APPROVAL") recipients = [row.assignedExpertId];
        else if (row.status === "PENDING_APPROVAL") recipients = directors.map((d) => d.id);
        else {
          const experts = await tx.user.findMany({
            where: { role: "LEGAL_EXPERT", active: true, OR: [{ scope: "NATIONAL" }, { province: row.province }] },
          });
          recipients = [...experts.map((e) => e.id), ...directors.map((d) => d.id)];
        }
        await tx.inquiry.update({
          where: { id: candidate.id },
          data: {
            remindersSent: nextCount,
            slaBreachedAt: row.slaBreachedAt ?? now,
            rowVersion: { increment: 1 },
          },
        });
        await this.notifications.fanout(tx, {
          recipientIds: recipients,
          eventCode: "SLA_REMINDER",
          title: "یادآوری مهلت رسیدگی",
          body: `پرونده ${row.trackingCode} از مهلت این گام گذشته است. یادآوری ${nextCount} از ${settings.maxReminders}.`,
          inquiryId: candidate.id,
        });
        if (nextCount >= settings.maxReminders) {
          const escalateTo = row.status === "PENDING_APPROVAL" ? directors.map((d) => d.id) : directors.map((d) => d.id);
          await this.notifications.fanout(tx, {
            recipientIds: escalateTo,
            eventCode: "SLA_ESCALATE",
            title: "تشدید مهلت رسیدگی",
            body: `یادآور سوم پرونده ${row.trackingCode} بی‌پاسخ ماند.${row.status === "PENDING_APPROVAL" ? " گیرنده پیکربندی‌شده مدیر ارشد است و تا تعیین نقش، مدیرکل مطلع شد." : ""}`,
            inquiryId: candidate.id,
          });
        }
        return true;
      });
      if (changed) count += 1;
    }
    return count;
  }
}
