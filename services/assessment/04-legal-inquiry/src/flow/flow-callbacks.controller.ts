import { Body, Controller, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { FlowCallbackGate } from "../lib/flowCallbackGate";
import { requireFlowRuntimeInternalSecret } from "../lib/flowCallbackAuth";
import { PrismaService } from "../common/prisma.service";
import { NotificationService } from "../notification/notification.service";
import { DomainError } from "../common/errors";
import { Public } from "../common/request";

/**
 * endpointهای task.send اسپک فلو lims.inquiry.lifecycle.v1.
 * فراخوانی server-to-server از flow-runtime (بدون هدر Gateway) — AuthGuard سراسری
 * با @Public() دور زده می‌شود و خودِ route با secret چک می‌شود؛ بعد از آن
 * گیت بیزینسی روی آینهٔ DB اجرا می‌شود.
 * الگو: services/assessment/03-internship/src/routes/flowCallbacks.ts
 */
@Public()
@Controller("api/flow-callbacks")
export class FlowCallbacksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gate: FlowCallbackGate,
    private readonly notifications: NotificationService,
  ) {}

  /** task.sideEffect — enqueue نامهٔ پرگار پس از تأیید (idempotent) */
  @Post("pargar/outbound")
  pargarOutbound(@Req() req: Request, @Body() body: { inquiryId?: string }) {
    this.assertSecret(req);
    const inquiryId = String(body?.inquiryId || "").trim();
    if (!inquiryId) throw new DomainError("شناسه پرونده الزامی است", 400, "VALIDATION");
    return this.prisma.$transaction(async (tx) => {
      const gate = await this.gate.assertPargarOutboundAllowed(inquiryId);
      if (!gate.ok) throw new DomainError(gate.message ?? "مجاز نیست", gate.message === "پرونده یافت نشد" ? 404 : 403, gate.message === "پرونده یافت نشد" ? "NOT_FOUND" : "FORBIDDEN");
      if (gate.idempotent) return { ok: true, idempotent: true };
      const inquiry = await tx.inquiry.findUnique({ where: { id: inquiryId } });
      if (!inquiry) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      const idempotencyKey = `${inquiry.id}:outbound`;
      await tx.pargarMessage.upsert({
        where: { idempotencyKey },
        create: {
          inquiryId: inquiry.id,
          direction: "OUTBOUND",
          idempotencyKey,
          payloadHash: `${inquiry.id}:${inquiry.updatedAt.getTime()}`,
          payload: { inquiryId: inquiry.id, trackingCode: inquiry.trackingCode, title: inquiry.title },
          status: "PENDING",
        },
        update: {},
      });
      return { ok: true };
    });
  }

  /** task.send — انتقال آینه به PUBLISHED پس از تأیید + انتخاب انتشار (idempotent) */
  @Post("inquiries/:id/publish")
  publish(@Req() req: Request, @Body() body: { publicTitle?: string; publicQuestion?: string }) {
    this.assertSecret(req);
    const id = String(req.params?.id || "").trim();
    if (!id) throw new DomainError("شناسه پرونده الزامی است", 400, "VALIDATION");
    return this.prisma.$transaction(async (tx) => {
      const gate = await this.gate.assertPublishAllowed(id);
      if (!gate.ok) throw new DomainError(gate.message ?? "مجاز نیست", gate.message === "پرونده یافت نشد" ? 404 : 403, gate.message === "پرونده یافت نشد" ? "NOT_FOUND" : "FORBIDDEN");
      if (gate.idempotent) return { ok: true, idempotent: true };
      const row = await tx.inquiry.findUnique({ where: { id } });
      if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      const approved = await tx.responseVersion.findFirst({
        where: { inquiryId: id, approvalStatus: "APPROVED" },
        orderBy: { version: "desc" },
      });
      await tx.inquiry.update({
        where: { id },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
          publicTitle: body?.publicTitle?.trim() || row.publicTitle || row.title,
          publicQuestion: body?.publicQuestion?.trim() || row.publicQuestion || row.description,
        },
      });
      if (approved) {
        await tx.responseVersion.update({ where: { id: approved.id }, data: { isLocked: true } });
      }
      await tx.workflowLog.create({ data: { inquiryId: id, action: "PUBLISH", fromStatus: row.status, toStatus: "PUBLISHED", actorId: "flow-runtime" } });
      return { ok: true };
    });
  }

  /** task.send — مختومه بدون انتشار پس از تأیید (idempotent) */
  @Post("inquiries/:id/close-answered")
  closeAnswered(@Req() req: Request) {
    this.assertSecret(req);
    const id = String(req.params?.id || "").trim();
    if (!id) throw new DomainError("شناسه پرونده الزامی است", 400, "VALIDATION");
    return this.prisma.$transaction(async (tx) => {
      const gate = await this.gate.assertCloseAnsweredAllowed(id);
      if (!gate.ok) throw new DomainError(gate.message ?? "مجاز نیست", gate.message === "پرونده یافت نشد" ? 404 : 403, gate.message === "پرونده یافت نشد" ? "NOT_FOUND" : "FORBIDDEN");
      if (gate.idempotent) return { ok: true, idempotent: true };
      const row = await tx.inquiry.findUnique({ where: { id } });
      if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      await tx.inquiry.update({
        where: { id },
        data: { status: "CLOSED", closedAt: new Date(), closeReason: "ANSWERED", deliveredAt: row.deliveredAt ?? new Date() },
      });
      await tx.workflowLog.create({ data: { inquiryId: id, action: "CLOSE_ANSWERED", fromStatus: row.status, toStatus: "CLOSED", actorId: "flow-runtime" } });
      return { ok: true };
    });
  }

  /** task.send — انقضا از وضعیت‌های فعال (idempotent) */
  @Post("inquiries/:id/expire")
  expire(@Req() req: Request) {
    this.assertSecret(req);
    const id = String(req.params?.id || "").trim();
    if (!id) throw new DomainError("شناسه پرونده الزامی است", 400, "VALIDATION");
    return this.prisma.$transaction(async (tx) => {
      const gate = await this.gate.assertExpireAllowed(id);
      if (!gate.ok) throw new DomainError(gate.message ?? "مجاز نیست", gate.message === "پرونده یافت نشد" ? 404 : 403, gate.message === "پرونده یافت نشد" ? "NOT_FOUND" : "FORBIDDEN");
      if (gate.idempotent) return { ok: true, idempotent: true };
      const row = await tx.inquiry.findUnique({ where: { id } });
      if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      await tx.inquiry.update({ where: { id }, data: { status: "EXPIRED", closedAt: new Date(), expiredStage: row.status } });
      await tx.workflowLog.create({ data: { inquiryId: id, action: "EXPIRE", fromStatus: row.status, toStatus: "EXPIRED", actorId: "flow-runtime" } });
      return { ok: true };
    });
  }

  /** اعلان‌ها — صف در همان فراخوانی؛ ارسال بیرونی در flush */
  @Post("notifications/:kind")
  notify(@Req() req: Request, @Body() body: { eventCode?: string; recipientIds?: string[]; title?: string; body?: string; inquiryId?: string }) {
    this.assertSecret(req);
    const check = this.gate.assertNotificationPayload(body ?? {});
    if (!check.ok) throw new DomainError(check.message ?? "payload نامعتبر", 400, "VALIDATION");
    const ids = [...new Set((body.recipientIds ?? []).map(String).filter(Boolean))];
    return this.prisma.$transaction(async (tx) => {
      await this.notifications.fanout(tx, {
        recipientIds: ids,
        eventCode: String(body.eventCode),
        title: String(body.title),
        body: String(body.body ?? ""),
        inquiryId: body.inquiryId,
      });
      return { ok: true, queued: ids.length };
    });
  }

  private assertSecret(req: Request): void {
    if (!requireFlowRuntimeInternalSecret(req)) {
      throw new DomainError("Unauthorized", 401, "UNAUTHORIZED");
    }
  }
}
