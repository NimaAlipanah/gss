import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";

/**
 * گیت بیزینسی callbackهای flow-runtime — الگو: flowCallbackIssuePermit.ts کارورزی.
 * secret به‌تنهایی کافی نیست؛ وضعیت مجاز فقط از ردیف آینهٔ DB خوانده می‌شود.
 * هر callback باید idempotent باشد (تکرار → success بدون دوباره‌کاری).
 */
@Injectable()
export class FlowCallbackGate {
  constructor(private readonly prisma: PrismaService) {}

  /** صدور نامهٔ پرگار — فقط از APPROVED/PUBLISHED/CLOSED (پس از تأیید مدیرکل) */
  async assertPargarOutboundAllowed(inquiryId: string): Promise<{ ok: boolean; idempotent?: boolean; message?: string }> {
    const row = await this.prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { id: true, status: true, pargarLetterNo: true } });
    if (!row) return { ok: false, message: "پرونده یافت نشد" };
    if (row.pargarLetterNo) return { ok: true, idempotent: true };
    if (!["APPROVED", "PUBLISHED", "CLOSED"].includes(row.status)) {
      return { ok: false, message: "ارسال پرگار فقط پس از تأیید مدیرکل مجاز است" };
    }
    return { ok: true };
  }

  /** انتشار در بانک پرسش‌ها — فقط از APPROVED (وضعیت گذرا) با تصمیم تأیید ثبت‌شده */
  async assertPublishAllowed(inquiryId: string): Promise<{ ok: boolean; idempotent?: boolean; message?: string }> {
    const row = await this.prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { id: true, status: true, publishedAt: true } });
    if (!row) return { ok: false, message: "پرونده یافت نشد" };
    if (row.status === "PUBLISHED" && row.publishedAt) return { ok: true, idempotent: true };
    if (row.status !== "APPROVED") {
      return { ok: false, message: "انتشار فقط از وضعیت تأییدشده مجاز است" };
    }
    return { ok: true };
  }

  /** بستن بدون انتشار — فقط از APPROVED */
  async assertCloseAnsweredAllowed(inquiryId: string): Promise<{ ok: boolean; idempotent?: boolean; message?: string }> {
    const row = await this.prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { id: true, status: true, closedAt: true } });
    if (!row) return { ok: false, message: "پرونده یافت نشد" };
    if (row.status === "CLOSED" && row.closedAt) return { ok: true, idempotent: true };
    if (row.status !== "APPROVED") {
      return { ok: false, message: "مختومه‌سازی فقط از وضعیت تأییدشده مجاز است" };
    }
    return { ok: true };
  }

  /** انقضا — فقط از وضعیت‌های فعال جریان */
  async assertExpireAllowed(inquiryId: string): Promise<{ ok: boolean; idempotent?: boolean; message?: string }> {
    const row = await this.prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { id: true, status: true } });
    if (!row) return { ok: false, message: "پرونده یافت نشد" };
    if (row.status === "EXPIRED") return { ok: true, idempotent: true };
    if (!["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"].includes(row.status)) {
      return { ok: false, message: "انقضا فقط در جریان بررسی مجاز است" };
    }
    return { ok: true };
  }

  /** اعلان — همیشه قابل صف شدن؛ فقط پیام معتبر می‌خواهد */
  assertNotificationPayload(body: { eventCode?: unknown; recipientIds?: unknown; title?: unknown }): { ok: boolean; message?: string } {
    if (typeof body.eventCode !== "string" || !body.eventCode.trim()) return { ok: false, message: "eventCode الزامی است" };
    if (!Array.isArray(body.recipientIds) || body.recipientIds.length === 0) return { ok: false, message: "recipientIds الزامی است" };
    if (typeof body.title !== "string" || !body.title.trim()) return { ok: false, message: "title الزامی است" };
    return { ok: true };
  }
}
