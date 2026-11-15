import { Injectable } from "@nestjs/common";
import { CommentStatus, Prisma } from "@prisma/client";
import {
  APPLICANT_ROLES,
  COMMENT_TYPE_LABELS,
  findBlockedContent,
  LIMITS,
  transitionComment,
  actorKind,
  CommentAction,
} from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { AuditService } from "../common/audit.service";
import { DomainError } from "../common/errors";
import { AuthUser, RequestMeta } from "../common/request";
import { NotificationService } from "../notification/notification.service";
import { AuthService } from "../auth/auth.service";

@Injectable()
export class CommentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
    private readonly auth: AuthService,
  ) {}

  async create(
    user: AuthUser,
    inquiryId: string,
    input: { type: "NORMAL" | "SUPPLEMENTARY" | "ERROR_REPORT"; text: string; captchaId: string; captchaAnswer: string },
    meta: RequestMeta,
  ) {
    if (!APPLICANT_ROLES.includes(user.role)) {
      throw new DomainError("ثبت نظر برای کاربران نهایی است", 403, "FORBIDDEN");
    }
    await this.auth.consumeCaptcha(input.captchaId, input.captchaAnswer);
    const blocked = findBlockedContent(input.text);
    if (blocked) throw new DomainError(blocked, 400, "CONTENT");
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId } });
    if (!inquiry || inquiry.status !== "PUBLISHED") {
      throw new DomainError("نظر فقط برای پاسخ منتشرشده ثبت می‌شود", 400, "COMMENT");
    }
    const experts = await this.prisma.user.findMany({ where: { role: "LEGAL_EXPERT", active: true, scope: "NATIONAL" } });
    const comment = await this.prisma.$transaction(async (tx) => {
      const since = new Date(Date.now() - 24 * 3600_000);
      const count = await tx.comment.count({ where: { userId: user.id, createdAt: { gte: since } } });
      if (count >= LIMITS.commentsPerDay) throw new DomainError("محدودیت ثبت نظر در ۲۴ ساعت", 429, "RATE");
      const row = await tx.comment.create({
        data: { inquiryId, userId: user.id, type: input.type, text: input.text, status: "PENDING_EXPERT" },
      });
      await this.audit.record(tx, {
        actionType: "COMMENT_CREATE",
        userId: user.id,
        entity: "Comment",
        entityId: row.id,
        nextStatus: "PENDING_EXPERT",
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { inquiryId, type: input.type },
      });
      await this.notifications.fanout(tx, {
        recipientIds: experts.map((e) => e.id),
        eventCode: "COMMENT_PENDING",
        title: "نظر جدید",
        body: `نظر تازه‌ای از نوع ${COMMENT_TYPE_LABELS[input.type]} برای پرونده ${inquiry.trackingCode} ثبت شد.`,
        inquiryId,
      });
      return row;
    });
    return { id: comment.id, status: comment.status };
  }

  async mine(user: AuthUser) {
    const rows = await this.prisma.comment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { inquiry: { select: { trackingCode: true, title: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      text: row.text,
      status: row.status,
      rejectReason: row.rejectReason,
      expertReply: row.status === "APPROVED" ? row.expertReply : null,
      trackingCode: row.inquiry.trackingCode,
      title: row.inquiry.title,
      createdAt: row.createdAt,
    }));
  }

  async inbox(user: AuthUser, status?: string) {
    const where: Prisma.CommentWhereInput = {};
    if (user.role === "LEGAL_EXPERT") where.status = (status as CommentStatus) || "PENDING_EXPERT";
    else if (user.role === "DIRECTOR_GENERAL") where.status = (status as CommentStatus) || "PENDING_MANAGER";
    else throw new DomainError("شما مجوز انجام این اقدام را ندارید", 403, "FORBIDDEN");
    const rows = await this.prisma.comment.findMany({
      where,
      orderBy: { createdAt: "asc" },
      include: { inquiry: { select: { id: true, trackingCode: true, title: true, status: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      typeLabel: COMMENT_TYPE_LABELS[row.type],
      text: row.text,
      status: row.status,
      createdAt: row.createdAt,
      inquiry: row.inquiry,
    }));
  }

  async publishedFor(inquiryId: string) {
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { status: true } });
    if (!inquiry || inquiry.status !== "PUBLISHED") return [];
    const rows = await this.prisma.comment.findMany({
      where: { inquiryId, status: "APPROVED" },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      typeLabel: COMMENT_TYPE_LABELS[row.type],
      text: row.text,
      expertReply: row.expertReply,
      createdAt: row.createdAt,
      author: "کاربر سامانه",
    }));
  }

  async decide(
    user: AuthUser,
    id: string,
    input: { action: CommentAction; note?: string; expertReply?: string },
    meta: RequestMeta,
  ) {
    const comment = await this.prisma.comment.findUnique({ where: { id }, include: { inquiry: true } });
    if (!comment) throw new DomainError("نظر یافت نشد", 404, "NOT_FOUND");
    if (input.action === "SUGGEST_UNPUBLISH") {
      if (user.role !== "LEGAL_EXPERT" || comment.type !== "ERROR_REPORT") {
        throw new DomainError("این پیشنهاد فقط برای گزارش خطا است", 403, "FORBIDDEN");
      }
      const directors = await this.prisma.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
      await this.prisma.$transaction((tx) =>
        this.notifications.fanout(tx, {
          recipientIds: directors.map((d) => d.id),
          eventCode: "SUGGEST_UNPUBLISH",
          title: "پیشنهاد خروج از انتشار",
          body: `برای پرونده ${comment.inquiry.trackingCode} پیشنهاد خروج از انتشار ثبت شد.`,
          inquiryId: comment.inquiryId,
        }),
      );
      return { id, status: comment.status };
    }
    const result = transitionComment(comment.status, input.action, actorKind(user.role), input.note);
    if (!result.ok || !result.to) throw new DomainError(result.ok ? "اقدام نامعتبر است" : result.error, 409, result.ok ? "DOMAIN" : result.code);
    const directors = await this.prisma.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.comment.updateMany({
        where: { id, status: comment.status },
        data: {
          status: result.to,
          rejectReason: result.to === "REJECTED" ? input.note ?? null : comment.rejectReason,
          expertReply: input.expertReply ? input.expertReply : comment.expertReply,
          decidedById: user.id,
          decidedAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new DomainError("این نظر را همکار دیگری بررسی کرده است", 409, "CONFLICT");
      await this.audit.record(tx, {
        actionType: `COMMENT_${input.action}`,
        userId: user.id,
        prevStatus: comment.status,
        nextStatus: result.to,
        entity: "Comment",
        entityId: id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { inquiryId: comment.inquiryId },
      });
      const recipients = input.action === "REFER" ? directors.map((d) => d.id) : [comment.userId];
      await this.notifications.fanout(tx, {
        recipientIds: recipients,
        eventCode: input.action === "REFER" ? "COMMENT_REFERRED" : "COMMENT_DECIDED",
        title: input.action === "REFER" ? "ارجاع نظر" : "نتیجه بررسی نظر",
        body:
          input.action === "REFER"
            ? `نظری درباره پرونده ${comment.inquiry.trackingCode} برای تصمیم مدیرکل ارجاع شد.`
            : `نظر شما درباره پرونده ${comment.inquiry.trackingCode} ${result.to === "APPROVED" ? "تأیید و منتشر شد" : "رد شد"}.`,
        inquiryId: comment.inquiryId,
      });
    });
    return { id, status: result.to };
  }

  async rate(user: AuthUser, inquiryId: string, helpful: boolean) {
    if (!APPLICANT_ROLES.includes(user.role)) throw new DomainError("امتیازدهی برای کاربران نهایی است", 403, "FORBIDDEN");
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId } });
    const ownClosed = inquiry?.status === "CLOSED" && inquiry.closeReason === "ANSWERED_NOT_PUBLISHED" && inquiry.submitterId === user.id;
    if (!inquiry || (inquiry.status !== "PUBLISHED" && !ownClosed)) throw new DomainError("امتیاز فقط برای پاسخ ابلاغ‌شده ثبت می‌شود", 400, "RATING");
    const row = await this.prisma.rating.upsert({
      where: { inquiryId_userId: { inquiryId, userId: user.id } },
      create: { inquiryId, userId: user.id, helpful },
      update: { helpful },
    });
    const counts = await this.prisma.rating.groupBy({ by: ["helpful"], where: { inquiryId }, _count: true });
    return {
      helpful: row.helpful,
      helpfulCount: counts.find((item) => item.helpful)?._count ?? 0,
      unhelpfulCount: counts.find((item) => !item.helpful)?._count ?? 0,
    };
  }
}
