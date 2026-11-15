import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InquiryStatus } from "@prisma/client";
import { transition } from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { AuditService } from "../common/audit.service";
import { NotificationService } from "../notification/notification.service";
import { InquiryService } from "../inquiry/inquiry.service";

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
      select: { id: true },
    });
    const system = await this.prisma.user.findUnique({ where: { username: "system" } });
    const directors = await this.prisma.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
    let count = 0;
    for (const candidate of rows) {
      const changed = await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ status: InquiryStatus; createdAt: Date; assignedExpertId: string | null; submitterId: string; trackingCode: string }[]>`
          SELECT status, "createdAt", "assignedExpertId", "submitterId", "trackingCode" FROM inquiries WHERE id = ${candidate.id} FOR UPDATE
        `;
        const row = locked[0];
        if (!row || !OPEN.includes(row.status) || row.createdAt >= cutoff) return false;
        const result = transition(row.status, { type: "EXPIRE" }, "SYSTEM");
        if (!result.ok) return false;
        const stage = row.status === "PENDING_APPROVAL" ? "DG" : "EXPERT";
        await tx.inquiry.update({
          where: { id: candidate.id },
          data: { status: "EXPIRED", closedAt: now, expiredStage: stage, rowVersion: { increment: 1 } },
        });
        await tx.workflowLog.create({
          data: { inquiryId: candidate.id, action: "EXPIRE", fromStatus: row.status, toStatus: "EXPIRED", actorId: system?.id, note: stage },
        });
        await this.audit.record(tx, {
          actionType: "EXPIRE",
          userId: system?.id,
          prevStatus: row.status,
          nextStatus: "EXPIRED",
          entity: "Inquiry",
          entityId: candidate.id,
          payload: { trackingCode: row.trackingCode, expiredStage: stage },
        });
        await this.notifications.fanout(tx, {
          recipientIds: [row.submitterId, row.assignedExpertId, ...directors.map((d) => d.id)].filter((id): id is string => !!id),
          eventCode: "INQUIRY_EXPIRED",
          title: "انقضای مهلت استعلام",
          body: `مهلت رسیدگی به استعلام ${row.trackingCode} در مرحله ${stage === "DG" ? "مدیرکل" : "کارشناس"} پایان یافت.`,
          inquiryId: candidate.id,
        });
        return true;
      });
      if (changed) count += 1;
    }
    return count;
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
