import { createHash } from "crypto";
import { Injectable } from "@nestjs/common";
import { InquiryStatus, Prisma, Role as PrismaRole } from "@prisma/client";
import {
  assertPublicText,
  APPLICANT_ROLES,
  APPLICANT_TYPE_LABELS,
  capabilities,
  canViewInquiry,
  CATEGORY_LABELS,
  currentJalaliYear,
  DUPLICATE_SUBJECT_THRESHOLD,
  fieldAccess,
  FieldName,
  jaccard,
  LIMITS,
  maskNationalCode,
  normalizePersian,
  rankSimilar,
  REJECT_REASONS,
  RETURN_REASONS,
  Role,
  SIMILARITY_BLOCK_THRESHOLD,
  slaLevel,
  SLA_LEVEL_LABELS,
  STATUS_META,
  transition,
  actorKind,
  ApplicantType,
} from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { CryptoService } from "../common/crypto.service";
import { AuditService } from "../common/audit.service";
import { DomainError } from "../common/errors";
import { AuthUser, RequestMeta } from "../common/request";
import { similarSearchMeta } from "../lib/trgmIndex";
import { SettingsService } from "../settings/settings.service";
import { NotificationService } from "../notification/notification.service";
import { FileService, Uploaded } from "../files/file.service";
import { AuthService } from "../auth/auth.service";
import { MockHrmClient, MockPargarClient, MockSignatureProvider } from "../integration/adapters";
import {
  advanceLifecycleDecision,
  ensureLifecycleInstance,
  startLifecycleAfterCreate,
} from "../lib/inquiryFlowOrchestration";
import { runPargarInboundLifecycle } from "../lib/pargarInboundLifecycle";
import {
  approveAlreadyTerminal,
  finishApproveAfterDomain,
  isApproveFlowSyncPending,
} from "../lib/approveFlowSync";
import { runClaimedFlowDecision } from "../lib/claimedFlowDecision";
import { claimInquiryForFlowDecision } from "../lib/lifecycleFlowGate";
import { prepareReleaseFlowSync, REASSIGN_FLOW } from "../lib/assignmentFlowSync";

const detailInclude = {
  category: true,
  submitter: true,
  assignee: true,
  responses: { orderBy: { version: "desc" as const }, include: { expert: true, attachments: true } },
  attachments: true,
};

type InquiryRow = Prisma.InquiryGetPayload<{ include: typeof detailInclude }>;

@Injectable()
export class InquiryService {
  private readonly hrm = new MockHrmClient();
  private readonly signer = new MockSignatureProvider();
  private readonly pargar = new MockPargarClient();

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly files: FileService,
    private readonly auth: AuthService,
  ) {}

  async faqSearch(query: Record<string, string | undefined>) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const pageSize = Math.min(20, Math.max(1, Number(query.pageSize ?? 10) || 10));
    const where: Prisma.InquiryWhereInput = { status: "PUBLISHED", publicTitle: { not: null } };
    if (query.q) where.OR = [{ publicTitle: { contains: query.q } }, { publicQuestion: { contains: query.q } }];
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.categoryCode) {
      where.AND = [
        {
          OR: [{ category: { code: query.categoryCode } }, { category: { parent: { code: query.categoryCode } } }],
        },
      ];
    }
    const [total, rows] = await Promise.all([
      this.prisma.inquiry.count({ where }),
      this.prisma.inquiry.findMany({
        where,
        orderBy: query.sort === "used" ? { usageCount: "desc" } : { publishedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { category: true },
      }),
    ]);
    return {
      page,
      pageSize,
      total,
      items: rows.map((row) => ({
        id: row.id,
        title: row.publicTitle,
        excerpt: (row.publicQuestion ?? "").slice(0, 180),
        categoryName: row.category.name,
        publishedAt: row.publishedAt,
        viewCount: row.viewCount,
      })),
    };
  }

  async faqDetail(id: string) {
    const row = await this.prisma.inquiry.findUnique({ where: { id }, include: detailInclude });
    if (!row || row.status !== "PUBLISHED" || !row.publicTitle) {
      throw new DomainError("پرسش منتشرشده‌ای با این شناسه نیست", 404, "NOT_FOUND");
    }
    await this.prisma.inquiry.update({ where: { id }, data: { viewCount: { increment: 1 } } });
    const version = row.responses.find((item) => item.approvalStatus === "APPROVED");
    const ratings = await this.prisma.rating.groupBy({ by: ["helpful"], where: { inquiryId: id }, _count: true });
    return {
      id: row.id,
      title: row.publicTitle,
      question: row.publicQuestion,
      categoryName: row.category.name,
      publishedAt: row.publishedAt,
      viewCount: row.viewCount + 1,
      response: version?.text ?? "",
      references: version ? asStrings(version.references) : [],
      signedAt: version?.signedAt ?? null,
      attachments: (version?.attachments ?? []).map(fileBrief),
      helpful: ratings.find((r) => r.helpful)?._count ?? 0,
      unhelpful: ratings.find((r) => !r.helpful)?._count ?? 0,
    };
  }

  /**
   * FAQ similar: in-memory Jaccard (not SQL % / gin_trgm).
   * trgm GIN only speeds inquiry list `searchText contains`; missing index → meta.degraded, not silent empty.
   */
  async similar(text: string) {
    const items = await this.similarItems(text);
    return { items, meta: similarSearchMeta(this.prisma.isTrgmReady()) };
  }

  private async similarItems(text: string) {
    const rows = await this.prisma.inquiry.findMany({
      where: { status: "PUBLISHED", publicTitle: { not: null } },
      orderBy: { usageCount: "desc" },
      take: 80,
      select: { id: true, publicTitle: true, publicQuestion: true },
    });
    return rankSimilar(
      text,
      rows.map((row) => ({ id: row.id, title: row.publicTitle ?? "", description: row.publicQuestion ?? "" })),
    ).map((item) => ({ id: item.id, title: item.title, score: Number(item.score.toFixed(2)) }));
  }

  async list(user: AuthUser, query: Record<string, string | undefined>) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(query.pageSize ?? 15) || 15));
    const where = this.whereFor(user, query);
    const orderBy =
      query.sort === "sla" ? [{ stepDueAt: "asc" as const }, { createdAt: "asc" as const }] : [{ createdAt: "desc" as const }];
    const [total, rows] = await Promise.all([
      this.prisma.inquiry.count({ where }),
      this.prisma.inquiry.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize, include: detailInclude }),
    ]);
    const settings = await this.settings.get();
    return {
      page,
      pageSize,
      total,
      items: rows.map((row) => this.present(row, user, settings.totalDays, true, settings)),
    };
  }

  async get(user: AuthUser, id: string) {
    const row = await this.load(id);
    this.assertView(user, row);
    const settings = await this.settings.get();
    const presented = this.present(row, user, settings.totalDays, false, settings);
    const hrmAllowed =
      presented.fields.hrm === "read" &&
      (user.role === "DIRECTOR_GENERAL" || row.assignedExpertId === user.id) &&
      ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"].includes(row.status);
    if (hrmAllowed && typeof presented.nationalCode === "string" && presented.nationalCode) {
      presented.hrm = await this.hrm.getPersonnel(presented.nationalCode);
      await this.prisma.$transaction((tx) =>
        this.audit.record(tx, {
          actionType: "PII_READ",
          userId: user.id,
          entity: "Inquiry",
          entityId: id,
          payload: { trackingCode: row.trackingCode, purpose: "HRM" },
        }),
      );
    }
    return presented;
  }

  async history(user: AuthUser, id: string) {
    const row = await this.load(id);
    this.assertView(user, row);
    const logs = await this.prisma.workflowLog.findMany({
      where: { inquiryId: id },
      orderBy: { createdAt: "asc" },
    });
    const actors = await this.prisma.user.findMany({
      where: { id: { in: logs.map((l) => l.actorId).filter((x): x is string => !!x) } },
    });
    const names = new Map(actors.map((a) => [a.id, a.fullName]));
    const applicant = APPLICANT_ROLES.includes(user.role);
    const visible = new Set(["CREATE", "ACCEPT", "APPROVE", "PUBLISH", "CLOSE_ANSWERED", "REJECT_INITIAL", "REJECT_FINAL", "EXPIRE", "WITHDRAW"]);
    return logs
      .filter((log) => (applicant ? visible.has(log.action) : true))
      .map((log) => {
        const label = log.toStatus ? STATUS_META[log.toStatus as keyof typeof STATUS_META] : undefined;
        const rejectNote = log.action === "REJECT_INITIAL" || log.action === "REJECT_FINAL" ? log.note : null;
        if (user.role === "ADMIN") {
          return { id: log.id, action: log.action, toStatus: log.toStatus, note: null, createdAt: log.createdAt, actorName: null };
        }
        return {
          id: log.id,
          action: log.action,
          fromStatus: applicant ? null : log.fromStatus,
          toStatus: log.toStatus,
          fromLabel: applicant ? null : log.fromStatus ? STATUS_META[log.fromStatus as keyof typeof STATUS_META]?.label : null,
          toLabel: applicant ? label?.publicLabel ?? null : label?.label ?? null,
          actorName: applicant ? null : log.actorId ? names.get(log.actorId) ?? "سامانه" : "سامانه",
          note: applicant ? rejectNote : log.note,
          createdAt: log.createdAt,
        };
      });
  }

  /**
   * Owner-only track-by-code (product contract).
   * Fields: statusLabel + timestamps only — no phone/national/title PII.
   * Guest → 401; non-owner / missing → 404 (no IDOR).
   */
  async track(code: string, user: AuthUser | null) {
    if (!user) throw new DomainError("برای پیگیری باید وارد شوید", 401, "AUTH");
    const row = await this.prisma.inquiry.findUnique({ where: { trackingCode: code.trim().toUpperCase() } });
    if (!row || row.submitterId !== user.id) throw new DomainError("پرونده‌ای با این کد رهگیری یافت نشد", 404, "NOT_FOUND");
    const meta = STATUS_META[row.status];
    return {
      statusLabel: meta.publicLabel,
      createdAt: row.createdAt,
      publishedAt: row.publishedAt,
      deliveredAt: row.deliveredAt,
      closedAt: row.closedAt,
    };
  }

  async createApplicant(user: AuthUser, dto: ApplicantDto, files: Uploaded[], meta: RequestMeta) {
    if (!APPLICANT_ROLES.includes(user.role)) {
      throw new DomainError("ثبت استعلام متقاضی از فرم مخصوص همان نقش انجام می‌شود", 403, "FORBIDDEN");
    }
    await this.auth.consumeCaptcha(dto.captchaId, dto.captchaAnswer);
    const profile = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!profile) throw new DomainError("کاربر یافت نشد", 404, "NOT_FOUND");
    const nationalCode = this.crypto.decrypt(profile.nationalCodeEnc);
    const phone = this.crypto.decrypt(profile.phoneEnc);
    if (!nationalCode || !/^09\d{9}$/.test(phone) || !profile.province) {
      throw new DomainError("اطلاعات هویتی از سامانه سها کامل نیست", 400, "PROFILE");
    }
    const applicantType: ApplicantType =
      user.role === "CULTURAL" && dto.applicantType === "HEIR" ? "HEIR" : roleApplicant(user.role);
    return this.createInquiry({
      user,
      meta,
      files,
      source: "PORTAL",
      assignedExpertId: null,
      answer: null,
      references: [],
      tags: [],
      dto: { ...dto, nationalCode, phone, province: profile.province, applicantType, personnelCode: profile.personnelCode ?? "" },
      similarity: true,
    });
  }

  async createF01(user: AuthUser, dto: F01Dto, files: Uploaded[], meta: RequestMeta) {
    if (user.role !== "LEGAL_EXPERT") throw new DomainError("فرم F01 مخصوص کارشناس حقوقی است", 403, "FORBIDDEN");
    return this.createInquiry({
      user,
      meta,
      files,
      source: "EXPERT",
      assignedExpertId: user.id,
      answer: dto.answer,
      references: dto.references ?? [],
      tags: dto.tags ?? [],
      dto,
      similarity: false,
    });
  }

  async accept(user: AuthUser, id: string, meta: RequestMeta) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "accept");
    return this.flowThenMutate(user, id, meta, row, "ACCEPT", {}, undefined, async (tx, current) => {
      const next = "IN_REVIEW" as InquiryStatus;
      await this.applyStatus(tx, current, next, user, "ACCEPT", null, meta);
      await tx.inquiry.update({ where: { id }, data: { assignedExpertId: user.id } });
      return { id, status: next };
    });
  }

  async rejectInitial(user: AuthUser, id: string, input: { reasonCode: string; note: string }, meta: RequestMeta) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "rejectInitial");
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      "REJECT_INITIAL",
      { reasonCode: input.reasonCode },
      input.note,
      async (tx, current) => {
        const next = "REJECTED" as InquiryStatus;
        await this.applyStatus(tx, current, next, user, "REJECT_INITIAL", input.note, meta, {
          rejectReason: input.reasonCode,
          rejectNote: input.note,
          rejectedByRole: user.role as PrismaRole,
          closedAt: new Date(),
        });
        await this.notifications.fanout(tx, {
          recipientIds: [current.submitterId],
          eventCode: "INQUIRY_REJECTED",
          title: "رد استعلام",
          body: `استعلام ${current.trackingCode} پذیرفته نشد. علت: ${REJECT_REASONS[input.reasonCode as keyof typeof REJECT_REASONS] ?? input.reasonCode}. ${input.note}`,
          inquiryId: id,
        });
        return { id, status: next };
      },
    );
  }

  async refer(user: AuthUser, id: string, input: { toExpertId: string; note: string }, meta: RequestMeta) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "refer");
    const target = await this.prisma.user.findUnique({ where: { id: input.toExpertId } });
    if (!target || !target.active || target.role !== "LEGAL_EXPERT") {
      throw new DomainError("کارشناس مقصد معتبر نیست", 400, "REFERRAL");
    }
    if (target.id === row.assignedExpertId) throw new DomainError("پرونده هم‌اکنون نزد همین کارشناس است", 400, "REFERRAL");
    if (target.scope === "PROVINCE" && target.province !== row.province) {
      throw new DomainError("کارشناس مقصد در حوزه این پرونده نیست", 400, "SCOPE");
    }
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      "REFER",
      { toExpertId: target.id },
      input.note,
      async (tx, current) => {
        const history = Array.isArray(current.referralHistory) ? [...(current.referralHistory as unknown[])] : [];
        history.push({ from: current.assignedExpertId, to: target.id, reason: input.note, at: new Date().toISOString(), by: user.id });
        const settings = await this.settings.get();
        const windowMs = current.status === "PENDING_APPROVAL" ? settings.dgHours * 3600_000 : current.status === "IN_REVIEW" ? settings.draftingDays * 86_400_000 : current.status === "RETURNED" ? settings.revisionDays * 86_400_000 : settings.screeningHours * 3600_000;
        await tx.inquiry.update({
          where: { id },
          data: {
            assignedExpertId: target.id,
            referralCount: { increment: 1 },
            rowVersion: { increment: 1 },
            referralHistory: history as Prisma.InputJsonValue,
            stepStartedAt: new Date(),
            stepDueAt: new Date(Date.now() + windowMs),
            remindersSent: 0,
          },
        });
        await tx.workflowLog.create({
          data: { inquiryId: id, action: "REFER", fromStatus: current.status, toStatus: current.status, actorId: user.id, note: input.note || null },
        });
        await this.audit.record(tx, {
          actionType: "REFER",
          userId: user.id,
          prevStatus: current.status,
          nextStatus: current.status,
          entity: "Inquiry",
          entityId: id,
          ip: meta.ip,
          correlationId: meta.correlationId,
          payload: { trackingCode: current.trackingCode, toExpertId: target.id },
        });
        await this.notifications.fanout(tx, {
          recipientIds: [target.id, current.assignedExpertId].filter((value): value is string => !!value),
          eventCode: "INQUIRY_REFERRED",
          title: "ارجاع استعلام",
          body: `پرونده ${current.trackingCode} ارجاع شد.`,
          inquiryId: id,
        });
        return { id, status: current.status, assignedExpertId: target.id };
      },
    );
  }

  async saveResponse(
    user: AuthUser,
    id: string,
    input: { text: string; references: string[]; tags: string[]; publishProposed?: boolean; publicTitle?: string; publicQuestion?: string },
    meta: RequestMeta,
  ) {
    return this.mutate(user, id, meta, async (tx, row) => {
      await this.ensureCap(user, row, "editResponse");
      const latest = row.responses[0];
      if (latest && latest.approvalStatus === "DRAFT" && latest.expertId === user.id && !latest.isLocked) {
        await tx.responseVersion.update({
          where: { id: latest.id },
          data: { text: input.text, references: input.references, },
        });
      } else {
        const version = (latest?.version ?? 0) + 1;
        await tx.responseVersion.create({
          data: {
            inquiryId: id,
            version,
            text: input.text,
            references: input.references,
            expertId: user.id,
            approvalStatus: "DRAFT",
          },
        });
      }
      await tx.inquiry.update({
        where: { id },
        data: {
          tags: input.tags.length ? input.tags : undefined,
          rowVersion: { increment: 1 },
          publicTitle: input.publicTitle === undefined ? undefined : input.publicTitle || null,
          publicQuestion: input.publicQuestion === undefined ? undefined : input.publicQuestion || null,
          publishProposed: input.publishProposed,
        },
      });
      await this.audit.record(tx, {
        actionType: "RESPONSE_DRAFT",
        userId: user.id,
        prevStatus: row.status,
        nextStatus: row.status,
        entity: "Inquiry",
        entityId: id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { trackingCode: row.trackingCode },
      });
      return { id, status: row.status };
    });
  }

  async addResponseFiles(user: AuthUser, id: string, files: Uploaded[], meta: RequestMeta) {
    const prepared = await this.files.prepare(files);
    try {
      return await this.mutate(user, id, meta, async (tx, row) => {
        await this.ensureCap(user, row, "editResponse");
        const latest = row.responses[0];
        if (latest && latest.approvalStatus !== "DRAFT") throw new DomainError("پس از ارسال، پیوست پاسخ قفل است", 409, "LOCKED");
        let draftId = latest && latest.approvalStatus === "DRAFT" ? latest.id : null;
        if (!draftId) {
          const created = await tx.responseVersion.create({
            data: { inquiryId: id, version: (latest?.version ?? 0) + 1, text: "", references: [], expertId: user.id, approvalStatus: "DRAFT" },
          });
          draftId = created.id;
        }
        await this.files.link(tx, prepared, { type: "RESPONSE", responseId: draftId }, user.id);
        await tx.inquiry.update({ where: { id }, data: { rowVersion: { increment: 1 } } });
        await this.audit.record(tx, { actionType: "ATTACHMENT", userId: user.id, entity: "Inquiry", entityId: id, prevStatus: row.status, nextStatus: row.status, ip: meta.ip, correlationId: meta.correlationId, payload: { count: prepared.length } });
        return { id, files: prepared.length };
      });
    } catch (error) {
      await this.files.discard(prepared);
      throw error;
    }
  }

  async submitForApproval(
    user: AuthUser,
    id: string,
    meta: RequestMeta,
    pub: { publishProposed?: boolean; publicTitle?: string; publicQuestion?: string } = {},
  ) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "submitForApproval");
    const latest = row.responses[0];
    if (!latest || latest.approvalStatus !== "DRAFT") {
      throw new DomainError("پیش‌نویس پاسخ را تکمیل کنید", 400, "RESPONSE_REQUIRED");
    }
    const refs = asStrings(latest.references);
    const attachments = await this.prisma.attachment.count({ where: { responseId: latest.id } });
    if (latest.text.trim().length < 50 || (refs.length === 0 && attachments === 0)) {
      throw new DomainError("پاسخ باید حداقل ۵۰ نویسه و دارای استناد حقوقی یا پیوست باشد", 400, "RESPONSE_REQUIRED");
    }
    const publishProposed = Boolean(pub.publishProposed);
    const publicTitle = pub.publicTitle || row.publicTitle || "";
    const publicQuestion = pub.publicQuestion || row.publicQuestion || "";
    const pii = assertPublicText({ publishProposed, publicTitle, publicQuestion }, row.submitter.fullName);
    if (pii) throw new DomainError(pii, 400, "PII");
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      "SUBMIT_FOR_APPROVAL",
      {
        responseLength: latest.text.trim().length,
        hasLegalReference: refs.length > 0 || attachments > 0,
        publishProposed,
      },
      undefined,
      async (tx, current) => {
        if (publishProposed) {
          await tx.inquiry.update({
            where: { id },
            data: { publishProposed: true, publicTitle, publicQuestion },
          });
        }
        const next = "PENDING_APPROVAL" as InquiryStatus;
        await tx.responseVersion.update({ where: { id: latest.id }, data: { approvalStatus: "SUBMITTED", isLocked: true } });
        await this.applyStatus(tx, current, next, user, "SUBMIT_FOR_APPROVAL", null, meta);
        const directors = await tx.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
        await this.notifications.fanout(tx, {
          recipientIds: directors.map((d) => d.id),
          eventCode: "INQUIRY_PENDING_REVIEW",
          title: "استعلام در انتظار تأیید",
          body: `پرونده ${current.trackingCode} برای تأیید مدیرکل ارسال شد.`,
          inquiryId: id,
        });
        return { id, status: next };
      },
    );
  }

  async decide(
    user: AuthUser,
    id: string,
    input:
      | { decision: "APPROVE"; confirmSign: true; publishToFaq: boolean; responseVersionId: string }
      | { decision: "RETURN"; reasonCode: string; note: string }
      | { decision: "REJECT"; reasonCode: string; note: string },
    meta: RequestMeta,
  ) {
    const row = await this.load(id);
    const latest = row.responses[0];
    if (!latest) throw new DomainError("پاسخی برای تصمیم وجود ندارد", 400, "RESPONSE_REQUIRED");
    const isAuthor = latest.expertId === user.id;

    if (input.decision === "APPROVE") {
      const authors = new Set(row.responses.map((version) => version.expertId));
      const wroteIt = authors.has(user.id) || row.submitterId === user.id;
      if (user.role !== "DIRECTOR_GENERAL" || wroteIt) {
        throw new DomainError("این اقدام در وضعیت فعلی پرونده یا برای نقش شما مجاز نیست", 403, "FORBIDDEN");
      }

      // Already published/closed via callback — idempotent, no second submitForm.
      if (approveAlreadyTerminal(row.status)) {
        if (input.responseVersionId !== latest.id) {
          throw new DomainError("تصمیم باید روی آخرین نسخه قفل‌شده باشد", 409, "VERSION");
        }
        return { id, status: row.status };
      }

      const publishToFaq =
        row.status === "APPROVED" ? Boolean(row.publishToFaq) : Boolean(input.publishToFaq);
      const flowDecision = publishToFaq ? "APPROVE_PUBLISH" : "APPROVE_PRIVATE";

      // Domain already APPROVED; only sync Flow (no re-sign).
      if (isApproveFlowSyncPending({ status: row.status, responseApprovalStatus: latest.approvalStatus })) {
        if (input.responseVersionId !== latest.id) {
          throw new DomainError("تصمیم باید روی آخرین نسخه قفل‌شده باشد", 409, "VERSION");
        }
        const synced = await finishApproveAfterDomain({
          advanceFlow: () => advanceLifecycleDecision(user, row, flowDecision, { publishToFaq }),
          readStatus: async () =>
            (await this.prisma.inquiry.findUnique({ where: { id }, select: { status: true } }))?.status,
          onFlowSyncPending: async (error) => {
            await this.prisma.workflowLog
              .create({
                data: {
                  inquiryId: id,
                  action: "FLOW_SYNC_PENDING",
                  actorId: user.id,
                  fromStatus: "APPROVED",
                  toStatus: "APPROVED",
                  note: error instanceof Error ? error.message : "flow sync failed",
                },
              })
              .catch(() => undefined);
          },
        });
        return { id, status: synced.status };
      }

      await this.ensureCap(user, row, "approve", wroteIt);
      if (input.responseVersionId !== latest.id || latest.approvalStatus !== "SUBMITTED") {
        throw new DomainError("تصمیم باید روی آخرین نسخه قفل‌شده باشد", 409, "VERSION");
      }
      const settings = await this.settings.get();
      if (settings.signatureFailNext) {
        await this.settings.update({ signatureFailNext: false });
        throw new DomainError("امضای دیجیتال انجام نشد. پرونده در انتظار تأیید ماند", 503, "SIGN_FAILED");
      }
      if (publishToFaq) {
        const invalid = assertPublicText({
          publishProposed: true,
          publicTitle: row.publicTitle ?? "",
          publicQuestion: row.publicQuestion ?? "",
        }, row.submitter.fullName);
        if (invalid) throw new DomainError(invalid, 400, "PUBLIC_TEXT");
      }
      // mutate-then-flow: امضا در DB؛ اگر فلو fail شود APPROVED می‌ماند + FLOW_SYNC_PENDING (قابل retry).
      await this.mutate(user, id, meta, async (tx, current) => {
        const files = await tx.attachment.findMany({ where: { responseId: latest.id }, orderBy: { id: "asc" } });
        const textHash = createHash("sha256")
          .update(
            JSON.stringify({
              text: latest.text,
              references: asStrings(latest.references),
              files: files.map((file) => file.sha256),
              version: latest.version,
              trackingCode: current.trackingCode,
            }),
          )
          .digest("hex");
        const signature = await this.signer.sign({
          inquiryId: id,
          responseId: latest.id,
          signerId: user.id,
          textHash,
        });
        await tx.responseVersion.update({
          where: { id: latest.id },
          data: {
            approvalStatus: "APPROVED",
            isLocked: true,
            signedAt: new Date(signature.signedAt),
            signature: signature as unknown as Prisma.InputJsonValue,
          },
        });
        await tx.decision.create({
          data: { inquiryId: id, responseVersionId: latest.id, decision: "APPROVE", decidedById: user.id },
        });
        await this.applyStatus(tx, current, "APPROVED", user, "APPROVE", null, meta, {
          deliveredAt: new Date(),
          publishToFaq,
        });
        await this.notifications.fanout(tx, {
          recipientIds: [current.submitterId],
          eventCode: "INQUIRY_FINAL_ANSWER",
          title: "پاسخ استعلام ابلاغ شد",
          body: `پاسخ امضاشده پرونده ${current.trackingCode} برای شما ثبت شد.`,
          inquiryId: id,
        });
        await this.notifications.fanout(tx, {
          recipientIds: [latest.expertId],
          eventCode: "INQUIRY_APPROVED",
          title: "تأیید استعلام",
          body: `پرونده ${current.trackingCode} تأیید شد.`,
          inquiryId: id,
        });
        return { id };
      });
      const synced = await finishApproveAfterDomain({
        advanceFlow: () => advanceLifecycleDecision(user, row, flowDecision, { publishToFaq }),
        readStatus: async () =>
          (await this.prisma.inquiry.findUnique({ where: { id }, select: { status: true } }))?.status,
        onFlowSyncPending: async (error) => {
          await this.prisma.workflowLog
            .create({
              data: {
                inquiryId: id,
                action: "FLOW_SYNC_PENDING",
                actorId: user.id,
                fromStatus: "APPROVED",
                toStatus: "APPROVED",
                note: error instanceof Error ? error.message : "flow sync failed",
              },
            })
            .catch(() => undefined);
        },
      });
      return { id, status: synced.status };
    }

    if (input.decision === "RETURN") {
      await this.ensureCap(user, row, "returnForFix", isAuthor);
      return this.flowThenMutate(
        user,
        id,
        meta,
        row,
        "RETURN",
        { reasonCode: input.reasonCode },
        input.note,
        async (tx, current) => {
          const next = "RETURNED" as InquiryStatus;
          const revisionCount = current.revisionCount + 1;
          await tx.responseVersion.update({
            where: { id: latest.id },
            data: { approvalStatus: "RETURNED", isLocked: true, returnNote: input.note, returnReason: input.reasonCode },
          });
          await tx.decision.create({
            data: {
              inquiryId: id,
              responseVersionId: latest.id,
              decision: "RETURN",
              reasonCode: input.reasonCode,
              note: input.note,
              decidedById: user.id,
            },
          });
          await this.applyStatus(tx, current, next, user, "RETURN", input.note, meta, { revisionCount });
          if (revisionCount > LIMITS.revisionAlertAfter) {
            const directors = await tx.user.findMany({ where: { role: "DIRECTOR_GENERAL", active: true } });
            await this.notifications.fanout(tx, {
              recipientIds: directors.map((d) => d.id),
              eventCode: "REVISION_THRESHOLD",
              title: "هشدار دفعات بازگشت",
              body: `پرونده ${current.trackingCode} بیش از ${LIMITS.revisionAlertAfter} بار بازگشت خورده است. نقش مدیر ارشد در سند تعریف نشده و هشدار برای مدیرکل ثبت شد.`,
              inquiryId: id,
            });
          }
          await this.notifications.fanout(tx, {
            recipientIds: [latest.expertId],
            eventCode: "INQUIRY_RETURNED",
            title: "بازگشت استعلام برای اصلاح",
            body: `پرونده ${current.trackingCode} بازگشت داده شد. علت: ${RETURN_REASONS[input.reasonCode as keyof typeof RETURN_REASONS]}. ${input.note}`,
            inquiryId: id,
          });
          return { id, status: next, revisionCount };
        },
      );
    }

    await this.ensureCap(user, row, "rejectFinal", isAuthor);
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      "REJECT_FINAL",
      { reasonCode: input.reasonCode },
      input.note,
      async (tx, current) => {
        const next = "REJECTED" as InquiryStatus;
        await tx.responseVersion.update({ where: { id: latest.id }, data: { approvalStatus: "REJECTED", isLocked: true } });
        await tx.decision.create({
          data: {
            inquiryId: id,
            responseVersionId: latest.id,
            decision: "REJECT",
            reasonCode: input.reasonCode,
            note: input.note,
            decidedById: user.id,
          },
        });
        await this.applyStatus(tx, current, next, user, "REJECT_FINAL", input.note, meta, {
          rejectReason: input.reasonCode,
          rejectNote: input.note,
          rejectedByRole: "DIRECTOR_GENERAL",
          closedAt: new Date(),
        });
        await this.notifications.fanout(tx, {
          recipientIds: [current.submitterId, latest.expertId],
          eventCode: "INQUIRY_REJECTED",
          title: "رد نهایی استعلام",
          body: `استعلام ${current.trackingCode} رد شد. علت: ${REJECT_REASONS[input.reasonCode as keyof typeof REJECT_REASONS]}. ${input.note}`,
          inquiryId: id,
        });
        return { id, status: next };
      },
    );
  }

  async reassign(user: AuthUser, id: string, input: { toExpertId: string; note: string }, meta: RequestMeta) {
    const row = await this.load(id);
    if (user.role === "DIRECTOR_GENERAL" && row.status === "PENDING_APPROVAL") {
      throw new DomainError("ارجاع در انتظار تأیید مجاز نیست", 409, "CONFLICT");
    }
    await this.ensureCap(user, row, "reassign");
    const target = await this.prisma.user.findUnique({ where: { id: input.toExpertId } });
    if (!target || !target.active || target.role !== "LEGAL_EXPERT") {
      throw new DomainError("کارشناس مقصد معتبر نیست", 400, "REFERRAL");
    }
    if (target.id === row.assignedExpertId) throw new DomainError("پرونده هم‌اکنون نزد همین کارشناس است", 400, "REFERRAL");
    if (target.scope === "PROVINCE" && target.province !== row.province) {
      throw new DomainError("کارشناس مقصد در حوزه این پرونده نیست", 400, "SCOPE");
    }
    // Spec REFER: same node, no status change — align DG reassign with expert refer (OCC + flow).
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      REASSIGN_FLOW.decision,
      { toExpertId: target.id },
      input.note,
      async (tx, current) => {
        const history = Array.isArray(current.referralHistory) ? [...(current.referralHistory as unknown[])] : [];
        history.push({ from: current.assignedExpertId, to: target.id, reason: input.note, at: new Date().toISOString(), by: user.id });
        const settings = await this.settings.get();
        const windowMs =
          current.status === "IN_REVIEW"
            ? settings.draftingDays * 86_400_000
            : current.status === "RETURNED"
              ? settings.revisionDays * 86_400_000
              : settings.screeningHours * 3600_000;
        await tx.inquiry.update({
          where: { id },
          data: {
            assignedExpertId: target.id,
            referralCount: { increment: 1 },
            rowVersion: { increment: 1 },
            referralHistory: history as Prisma.InputJsonValue,
            stepStartedAt: new Date(),
            stepDueAt: new Date(Date.now() + windowMs),
            remindersSent: 0,
          },
        });
        await tx.workflowLog.create({
          data: {
            inquiryId: id,
            action: "REASSIGN",
            fromStatus: current.status,
            toStatus: current.status,
            actorId: user.id,
            note: input.note,
          },
        });
        await this.audit.record(tx, {
          actionType: "REASSIGN",
          userId: user.id,
          entity: "Inquiry",
          entityId: id,
          prevStatus: current.status,
          nextStatus: current.status,
          ip: meta.ip,
          correlationId: meta.correlationId,
          payload: { to: target.id, flowDecision: REASSIGN_FLOW.decision },
        });
        await this.notifications.fanout(tx, {
          recipientIds: [target.id, current.assignedExpertId].filter((v): v is string => !!v),
          eventCode: "INQUIRY_REFERRED",
          title: "ارجاع مجدد",
          body: `پرونده ${current.trackingCode} ارجاع شد.`,
          inquiryId: id,
        });
        return { id, assignedExpertId: target.id };
      },
      { flowRoleOverride: REASSIGN_FLOW.flowRoleOverride },
    );
  }

  async release(user: AuthUser, id: string, input: { reason: string }, meta: RequestMeta) {
    const row = await this.load(id);
    if (row.assignedExpertId === user.id && row.status !== "SUBMITTED") {
      throw new DomainError("آزادسازی فقط در صف ورودی مجاز است", 409, "CONFLICT");
    }
    await this.ensureCap(user, row, "release");
    const flowPrep = await prepareReleaseFlowSync(user, id);
    return this.mutate(user, id, meta, async (tx, current) => {
      if (current.assignedExpertId === user.id && current.status !== "SUBMITTED") {
        throw new DomainError("آزادسازی فقط در صف ورودی مجاز است", 409, "CONFLICT");
      }
      await this.ensureCap(user, current, "release");
      await this.applyStatus(tx, current, current.status, user, "RELEASE", input.reason, meta, {
        assignee: { disconnect: true },
      });
      if (flowPrep.mode === "heal") {
        await tx.workflowLog.create({
          data: {
            inquiryId: id,
            action: "FLOW_RELEASE_HEAL",
            fromStatus: current.status,
            toStatus: current.status,
            actorId: user.id,
            note: flowPrep.instanceId,
          },
        });
      }
      return { id, status: current.status };
    });
  }

  async withdraw(user: AuthUser, id: string, meta: RequestMeta) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "withdraw");
    return this.flowThenMutate(user, id, meta, row, "WITHDRAW", {}, undefined, async (tx, current) => {
      const next = "CLOSED" as InquiryStatus;
      await this.applyStatus(tx, current, next, user, "WITHDRAW", null, meta, { closeReason: "WITHDRAWN", closedAt: new Date() });
      return { id, status: next };
    });
  }

  async unpublish(user: AuthUser, id: string, input: { reasonCode: string; note: string }, meta: RequestMeta) {
    const row = await this.load(id);
    await this.ensureCap(user, row, "unpublish");
    return this.flowThenMutate(
      user,
      id,
      meta,
      row,
      "UNPUBLISH",
      { reasonCode: input.reasonCode },
      input.note,
      async (tx, current) => {
        const next = "UNPUBLISHED" as InquiryStatus;
        await this.applyStatus(tx, current, next, user, "UNPUBLISH", input.note, meta, {
          unpublishReason: input.reasonCode,
          unpublishNote: input.note,
        });
        return { id, status: next };
      },
    );
  }

  async republish(user: AuthUser, id: string, input: { note: string }, meta: RequestMeta) {
    const row = await this.load(id);
    if (row.unpublishReason === "SUPERSEDED") throw new DomainError("پاسخ جایگزین‌شده قابل بازانتشار نیست", 409, "SUPERSEDED");
    await this.ensureCap(user, row, "republish");
    return this.flowThenMutate(user, id, meta, row, "REPUBLISH", {}, input.note, async (tx, current) => {
      const next = "PUBLISHED" as InquiryStatus;
      await this.applyStatus(tx, current, next, user, "REPUBLISH", input.note, meta, { publishedAt: new Date() });
      return { id, status: next };
    });
  }

  async archive(user: AuthUser, id: string, meta: RequestMeta) {
    return this.mutate(user, id, meta, async (tx, row) => {
      await this.ensureCap(user, row, "archive");
      await tx.inquiry.update({ where: { id }, data: { archivedAt: new Date() } });
      await tx.workflowLog.create({
        data: { inquiryId: id, action: "ARCHIVE", fromStatus: row.status, toStatus: row.status, actorId: user.id },
      });
      await this.audit.record(tx, {
        actionType: "ARCHIVE",
        userId: user.id,
        prevStatus: row.status,
        nextStatus: row.status,
        entity: "Inquiry",
        entityId: id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { trackingCode: row.trackingCode },
      });
      return { id, archived: true };
    });
  }

  async usePublished(user: AuthUser, id: string) {
    if (user.role !== "LEGAL_EXPERT" && user.role !== "DIRECTOR_GENERAL") {
      throw new DomainError("شما مجوز انجام این اقدام را ندارید", 403, "FORBIDDEN");
    }
    const current = await this.prisma.inquiry.findUnique({ where: { id } });
    if (!current || current.status !== "PUBLISHED") {
      throw new DomainError("فقط پاسخ منتشرشده قابل استفاده مجدد است", 400, "DOMAIN");
    }
    const row = await this.prisma.inquiry.update({ where: { id }, data: { usageCount: { increment: 1 } } });
    return { id, usageCount: row.usageCount };
  }

  private async createInquiry(input: {
    user: AuthUser;
    meta: RequestMeta;
    files: Uploaded[];
    source: "PORTAL" | "EXPERT" | "PARGAR";
    assignedExpertId: string | null;
    answer: string | null;
    references: string[];
    tags: string[];
    similarity: boolean;
    dto: {
      categoryCode: string;
      categoryId?: string;
      subject: string;
      description: string;
      applicantType: ApplicantType;
      province: string;
      phone: string;
      nationalCode: string;
      personnelCode?: string;
      contactEmail?: string;
      confirmDuplicate?: boolean;
      acknowledgeDifferent?: boolean;
      differentReason?: string;
    };
  }) {
    if (input.meta.idempotencyKey) {
      const prior = await this.prisma.idempotencyKey.findUnique({ where: { key: input.meta.idempotencyKey } });
      if (prior) {
        if (prior.userId !== input.user.id) throw new DomainError("این کلید تکرار برای کاربر دیگری است", 409, "IDEMPOTENCY");
        return prior.response;
      }
    }
    const category = await this.resolveCategory(input.dto.categoryCode, input.dto.categoryId);
    const blind = this.crypto.blindIndex(input.dto.nationalCode);
    await this.guardDuplicate(blind, input.dto.subject, input.dto.confirmDuplicate === true);
    if (input.similarity) await this.guardSimilarity(input.dto.subject, input.dto.description, input.dto);
    const prepared = await this.files.prepare(input.files);
    const settings = await this.settings.get();
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const trackingCode = await nextTrackingCode(tx);
        const now = new Date();
        const inquiry = await tx.inquiry.create({
          data: {
            trackingCode,
            title: input.dto.subject,
            description: input.dto.description,
            searchText: normalizePersian(`${input.dto.subject} ${input.dto.description}`),
            categoryId: category.id,
            submitterId: input.user.id,
            applicantType: input.dto.applicantType,
            province: input.dto.province,
            phoneEnc: this.crypto.encrypt(input.dto.phone),
            phoneBlind: this.crypto.blindIndex(input.dto.phone),
            contactEmail: input.dto.contactEmail || null,
            nationalCodeEnc: this.crypto.encrypt(input.dto.nationalCode),
            nationalCodeBlind: blind,
            personnelCode: input.dto.personnelCode || null,
            source: input.source,
            status: "SUBMITTED",
            assignedExpertId: input.assignedExpertId,
            tags: input.tags,
            similarityOverride: input.dto.differentReason || null,
            stepStartedAt: now,
            stepDueAt: new Date(now.getTime() + settings.stepHours * 3600_000),
          },
        });
        if (prepared.length) {
          await this.files.link(tx, prepared, { type: "INQUIRY", inquiryId: inquiry.id }, input.user.id);
        }
        if (input.answer) {
          await tx.responseVersion.create({
            data: {
              inquiryId: inquiry.id,
              version: 1,
              text: input.answer,
              references: input.references,
              expertId: input.user.id,
              approvalStatus: "DRAFT",
            },
          });
        }
        await tx.workflowLog.create({
          data: { inquiryId: inquiry.id, action: "CREATE", toStatus: "SUBMITTED", actorId: input.user.id },
        });
        await this.audit.record(tx, {
          actionType: "CREATE",
          userId: input.user.id,
          nextStatus: "SUBMITTED",
          entity: "Inquiry",
          entityId: inquiry.id,
          ip: input.meta.ip,
          correlationId: input.meta.correlationId,
          payload: { trackingCode, source: input.source, files: prepared.length },
        });
        await tx.slaTimer.create({
          data: { inquiryId: inquiry.id, step: "SUBMITTED", startedAt: now, dueAt: new Date(now.getTime() + settings.stepHours * 3600_000) },
        });
        const experts = await tx.user.findMany({
          where: {
            role: "LEGAL_EXPERT",
            active: true,
            OR: [{ scope: "NATIONAL" }, { province: input.dto.province }],
          },
        });
        await this.notifications.fanout(tx, {
          recipientIds: input.assignedExpertId ? [input.assignedExpertId] : experts.map((e) => e.id),
          eventCode: "INQUIRY_SUBMITTED",
          title: "استعلام جدید",
          body: `استعلام ${trackingCode} در کارتابل ثبت شد.`,
          inquiryId: inquiry.id,
        });
        if (settings.pargarMode === "REGISTRATION") await this.enqueuePargar(tx, inquiry, false);
        return inquiry;
      });
      await startLifecycleAfterCreate(input.user, {
        inquiryId: created.id,
        trackingCode: created.trackingCode,
        province: created.province,
        source: created.source,
        title: created.title,
      });
      const full = await this.load(created.id);
      const body = this.present(full, input.user, settings.totalDays, false);
      const message = `استعلام شما با موفقیت ثبت شد. کد رهگیری: ${created.trackingCode}`;
      const response = { message, inquiry: body };
      if (input.meta.idempotencyKey) {
        await this.prisma.idempotencyKey.create({
          data: {
            key: input.meta.idempotencyKey,
            userId: input.user.id,
            requestHash: createHash("sha256").update(created.trackingCode).digest("hex"),
            response: JSON.parse(JSON.stringify(response)) as Prisma.InputJsonValue,
          },
        });
      }
      return response;
    } catch (error) {
      await this.files.discard(prepared);
      throw error;
    }
  }

  private async guardDuplicate(blind: string, subject: string, confirm: boolean) {
    const since = new Date(Date.now() - LIMITS.duplicateWindowDays * 86_400_000);
    const rows = await this.prisma.inquiry.findMany({
      where: { nationalCodeBlind: blind, createdAt: { gte: since } },
      select: { id: true, title: true, trackingCode: true, createdAt: true },
    });
    const hits = rows.filter((row) => jaccard(subject, row.title) >= DUPLICATE_SUBJECT_THRESHOLD || normalizePersian(subject) === normalizePersian(row.title));
    if (hits.length && !confirm) {
      throw new DomainError("در ۷ روز گذشته استعلام مشابهی با این کد ملی و موضوع ثبت شده است", 409, "DUPLICATE_WARNING", {
        matches: hits,
      });
    }
  }

  private async guardSimilarity(
    subject: string,
    description: string,
    dto: { acknowledgeDifferent?: boolean; differentReason?: string },
  ) {
    const ranked = (await this.similar(`${subject} ${description}`)).items;
    const blocked = ranked.filter((item) => item.score >= SIMILARITY_BLOCK_THRESHOLD);
    if (!blocked.length) return;
    if (!dto.acknowledgeDifferent) {
      throw new DomainError("پرسش مشابهی در بانک پرسش‌ها وجود دارد", 409, "SIMILAR_BLOCK", { similar: blocked });
    }
    if (!dto.differentReason || normalizePersian(dto.differentReason).length < 10) {
      throw new DomainError("دلیل متفاوت بودن سؤال را بنویسید", 400, "SIMILAR_REASON");
    }
  }

  private async resolveCategory(code: string, categoryId?: string) {
    if (categoryId) {
      const row = await this.prisma.category.findUnique({ where: { id: categoryId }, include: { parent: true } });
      if (!row || !row.isActive) throw new DomainError("دسته‌بندی معتبر نیست", 400, "CATEGORY");
      const rootCode = row.code ?? row.parent?.code;
      if (rootCode && rootCode !== code) throw new DomainError("دسته‌بندی با گروه انتخاب‌شده هم‌خوان نیست", 400, "CATEGORY");
      return row;
    }
    const root = await this.prisma.category.findFirst({ where: { code, parentId: null, isActive: true } });
    if (!root) throw new DomainError("دسته‌بندی معتبر نیست", 400, "CATEGORY");
    return root;
  }

  private whereFor(user: AuthUser, query: Record<string, string | undefined>): Prisma.InquiryWhereInput {
    const where: Prisma.InquiryWhereInput = {};
    if (user.role === "LEGAL_EXPERT") {
      const pool: Prisma.InquiryWhereInput = { status: "SUBMITTED", assignedExpertId: null };
      if (user.scope === "PROVINCE") pool.province = user.province ?? "";
      where.AND = [{ OR: [{ assignedExpertId: user.id }, pool, { status: { in: ["PUBLISHED", "UNPUBLISHED"] } }] }];
    } else if (APPLICANT_ROLES.includes(user.role)) {
      where.submitterId = user.id;
    }
    if (query.status) {
      const statuses = query.status.split(",").map((s) => s.trim()).filter(Boolean) as InquiryStatus[];
      where.status = statuses.length === 1 ? statuses[0] : { in: statuses };
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.province && (user.role === "DIRECTOR_GENERAL" || user.scope === "NATIONAL")) where.province = query.province;
    if (query.q) where.searchText = { contains: normalizePersian(query.q) };
    if (query.mine === "1" && user.role === "LEGAL_EXPERT") where.assignedExpertId = user.id;
    if (query.queue === "incoming") {
      where.status = "SUBMITTED";
      where.assignedExpertId = null;
    }
    return where;
  }

  private async load(id: string): Promise<InquiryRow> {
    const row = await this.prisma.inquiry.findUnique({ where: { id }, include: detailInclude });
    if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
    return row;
  }

  private assertView(user: AuthUser, row: { submitterId: string; assignedExpertId: string | null; province: string; status: InquiryStatus }) {
    const ok = canViewInquiry(
      { id: user.id, role: user.role, scope: user.scope, province: user.province },
      row,
    );
    if (!ok) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
  }

  private async ensureCap(user: AuthUser, row: InquiryRow, key: keyof ReturnType<typeof capabilities>, isAuthor = false) {
    const settings = await this.settings.get();
    const cap = capabilities({
      role: user.role,
      status: row.status,
      isAssignee: row.assignedExpertId === user.id,
      assignedExpertId: row.assignedExpertId,
      inScope: this.inScope(user, row),
      isOwner: row.submitterId === user.id,
      isAuthor,
      responseLocked: false,
      archived: !!row.archivedAt,
      authenticated: true,
      source: row.source,
      closeReason: row.closeReason,
      expertToExpert: settings.expertToExpert,
      withdrawEnabled: settings.withdrawEnabled,
      superseded: row.unpublishReason === "SUPERSEDED",
    });
    if (!cap[key]) throw new DomainError("این اقدام در وضعیت فعلی پرونده یا برای نقش شما مجاز نیست", 403, "FORBIDDEN");
  }

  private inScope(user: AuthUser, row: { province: string; assignedExpertId: string | null; status?: InquiryStatus }) {
    if (user.role !== "LEGAL_EXPERT") return true;
    if (row.assignedExpertId === user.id) return true;
    if (user.scope === "NATIONAL") return !row.assignedExpertId;
    return !row.assignedExpertId && row.province === user.province;
  }

  private move(from: InquiryStatus, action: Parameters<typeof transition>[1], user: AuthUser): InquiryStatus {
    const result = transition(from, action, actorKind(user.role));
    if (!result.ok) throw new DomainError(result.error, result.code === "FORBIDDEN" ? 403 : 409, result.code);
    return result.to as InquiryStatus;
  }

  private async applyStatus(
    tx: Prisma.TransactionClient,
    row: { id: string; status: InquiryStatus; trackingCode: string },
    to: InquiryStatus,
    user: AuthUser,
    action: string,
    note: string | null,
    meta: RequestMeta,
    extra: Prisma.InquiryUpdateInput = {},
    actorId?: string,
  ) {
    const settings = await this.settings.get();
    const now = new Date();
    const reset = to === "IN_REVIEW" || to === "PENDING_APPROVAL" || to === "RETURNED" || to === "SUBMITTED";
    const windowMs =
      to === "SUBMITTED"
        ? settings.screeningHours * 3600_000
        : to === "IN_REVIEW"
          ? settings.draftingDays * 86_400_000
          : to === "RETURNED"
            ? settings.revisionDays * 86_400_000
            : settings.dgHours * 3600_000;
    await tx.inquiry.update({
      where: { id: row.id },
      data: {
        status: to,
        rowVersion: { increment: 1 },
        ...extra,
        ...(reset
          ? {
              stepStartedAt: now,
              stepDueAt: new Date(now.getTime() + windowMs),
              remindersSent: 0,
              slaBreachedAt: null,
            }
          : {}),
      },
    });
    if (reset) {
      await tx.slaTimer.create({
        data: {
          inquiryId: row.id,
          step: to,
          startedAt: now,
          dueAt: new Date(now.getTime() + settings.stepHours * 3600_000),
        },
      });
    }
    await tx.workflowLog.create({
      data: { inquiryId: row.id, action, fromStatus: row.status, toStatus: to, actorId: actorId ?? user.id, note },
    });
    await this.audit.record(tx, {
      actionType: action,
      userId: actorId ?? user.id,
      prevStatus: row.status,
      nextStatus: to,
      entity: "Inquiry",
      entityId: row.id,
      ip: meta.ip,
      correlationId: meta.correlationId,
      payload: { trackingCode: row.trackingCode },
    });
  }

  private async enqueuePargar(
    tx: Prisma.TransactionClient,
    inquiry: { id: string; trackingCode: string; title: string; description?: string },
    forceFail: boolean,
  ) {
    const payload = {
      inquiryId: inquiry.id,
      trackingCode: inquiry.trackingCode,
      title: inquiry.title,
      summary: (inquiry.description ?? "").slice(0, 500),
      letterDate: new Date().toISOString(),
      forceFail,
    };
    const idempotencyKey = `${inquiry.id}:outbound`;
    await tx.pargarMessage.upsert({
      where: { idempotencyKey },
      create: {
        inquiryId: inquiry.id,
        direction: "OUTBOUND",
        idempotencyKey,
        payloadHash: createHash("sha256").update(JSON.stringify(payload)).digest("hex"),
        payload,
        status: "PENDING",
      },
      update: {},
    });
  }

  async dispatchPargar(): Promise<void> {
    const pending = await this.prisma.pargarMessage.findMany({ where: { status: "PENDING", direction: "OUTBOUND" }, take: 20 });
    for (const message of pending) {
      const payload = message.payload as {
        inquiryId: string;
        trackingCode: string;
        title: string;
        summary: string;
        letterDate: string;
        forceFail?: boolean;
      };
      try {
        const result = await this.pargar.send(payload);
        await this.prisma.pargarMessage.update({
          where: { id: message.id },
          data: { status: "SENT", letterNo: result.letterNo, lastError: null },
        });
        if (payload.inquiryId) {
          await this.prisma.inquiry.update({ where: { id: payload.inquiryId }, data: { pargarLetterNo: result.letterNo } });
        }
      } catch (error) {
        const failed = await this.prisma.pargarMessage.update({
          where: { id: message.id },
          data: { status: "FAILED", retryCount: { increment: 1 }, lastError: (error as Error).message },
        });
        if (failed.retryCount === 1) {
          const admins = await this.prisma.user.findMany({ where: { role: "ADMIN", active: true } });
          await this.prisma.$transaction((tx) =>
            this.notifications.fanout(tx, {
              recipientIds: admins.map((a) => a.id),
              eventCode: "PARGAR_FAILED",
              title: "خطا در ارسال به پرگار",
              body: `ارسال پرونده ${payload.trackingCode} به پرگار ناموفق بود.`,
              inquiryId: payload.inquiryId,
            }),
          );
          await this.prisma.errorLog.create({
            data: { source: "pargar", message: (error as Error).message, detail: payload.trackingCode },
          });
        }
      }
    }
  }

  async retryPargar(id: string, user: AuthUser) {
    const row = await this.prisma.pargarMessage.findUnique({ where: { id }, include: { inquiry: true } });
    if (!row) throw new DomainError("پیام قابل ارسال مجدد نیست", 400, "PARGAR");
    const assignee = row.inquiry?.assignedExpertId === user.id;
    if (user.role !== "ADMIN" && !assignee) throw new DomainError("شما مجوز انجام این اقدام را ندارید", 403, "FORBIDDEN");
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.pargarMessage.updateMany({
        where: { id, status: "FAILED" },
        data: { status: "PENDING", lastError: null },
      });
      if (claimed.count !== 1) {
        throw new DomainError("پیام قابل ارسال مجدد نیست", 409, "PARGAR");
      }
      await this.audit.record(tx, {
        actionType: "PARGAR_RETRY",
        userId: user.id,
        entity: "PargarMessage",
        entityId: id,
        prevStatus: "FAILED",
        nextStatus: "PENDING",
        payload: { inquiryId: row.inquiryId },
      });
      return { id, status: "PENDING" as const };
    });
  }

  async cancelPargar(id: string, user: AuthUser) {
    const row = await this.prisma.pargarMessage.findUnique({ where: { id }, include: { inquiry: true } });
    if (!row || row.status !== "FAILED") throw new DomainError("فقط پیام ناموفق قابل انصراف است", 400, "PARGAR");
    const assignee = row.inquiry?.assignedExpertId === user.id;
    if (user.role !== "ADMIN" && !assignee) throw new DomainError("شما مجوز انجام این اقدام را ندارید", 403, "FORBIDDEN");
    await this.prisma.pargarMessage.update({ where: { id }, data: { status: "CANCELLED" } });
    return { id, status: "CANCELLED" };
  }

  async inboundPargar(body: { letterNo?: string; subject?: string; description?: string; province?: string; apiKey?: string }, meta: RequestMeta) {
    const expected = process.env.PARGAR_API_KEY || "dev-pargar-key";
    if (body.apiKey !== expected) throw new DomainError("کلید پرگار معتبر نیست", 401, "PARGAR");
    if (!body.letterNo || !body.subject || !body.description) {
      throw new DomainError("نامه ورودی پرگار ناقص است", 400, "PARGAR");
    }
    const letterNo = body.letterNo;
    const system = await this.prisma.user.findUnique({ where: { username: "system" } });
    if (!system) throw new DomainError("کاربر سامانه یافت نشد", 500, "CONFIG");
    const systemAuth: AuthUser = {
      id: system.id,
      username: system.username,
      fullName: system.fullName,
      role: system.role as Role,
      scope: system.scope as AuthUser["scope"],
      province: system.province,
      sessionId: "pargar-inbound",
    };

    const existing = await this.prisma.pargarMessage.findUnique({
      where: { idempotencyKey: `in:${letterNo}` },
      include: { inquiry: { select: { id: true, trackingCode: true, province: true, title: true } } },
    });
    if (existing?.inquiryId && existing.inquiry) {
      // Idempotent letter: ensure lifecycle exists (repair orphan from older builds).
      await runPargarInboundLifecycle({
        mode: "duplicate",
        user: systemAuth,
        inquiry: existing.inquiry,
        start: startLifecycleAfterCreate,
        ensure: ensureLifecycleInstance,
        compensate: async () => {},
      });
      return { inquiryId: existing.inquiryId, trackingCode: existing.inquiry.trackingCode, duplicate: true };
    }

    const category = await this.prisma.category.findFirst({ where: { code: "OTHER" } });
    if (!category) throw new DomainError("دسته‌بندی یافت نشد", 500, "CONFIG");
    const longEnough = body.description.length >= 50 ? body.description : `${body.description} ${"تکمیل‌شده از نامه پرگار. ".repeat(4)}`;
    const subject = body.subject.length >= 10 ? body.subject : `نامه پرگار ${body.letterNo}`;
    const created = await this.prisma.$transaction(async (tx) => {
      const trackingCode = await nextTrackingCode(tx);
      const now = new Date();
      const settings = await this.settings.get();
      const inquiry = await tx.inquiry.create({
        data: {
          trackingCode,
          title: subject.slice(0, 200),
          description: longEnough.slice(0, 15000),
          searchText: normalizePersian(`${subject} ${longEnough}`),
          categoryId: category.id,
          submitterId: system.id,
          applicantType: "STAFF",
          province: body.province || "تهران",
          source: "PARGAR",
          status: "SUBMITTED",
          pargarLetterNo: body.letterNo,
          stepStartedAt: now,
          stepDueAt: new Date(now.getTime() + settings.stepHours * 3600_000),
        },
      });
      await tx.pargarMessage.create({
        data: {
          inquiryId: inquiry.id,
          direction: "INBOUND",
          idempotencyKey: `in:${letterNo}`,
          payloadHash: createHash("sha256").update(letterNo).digest("hex"),
          payload: body,
          status: "SENT",
          letterNo: body.letterNo,
        },
      });
      await tx.workflowLog.create({
        data: { inquiryId: inquiry.id, action: "PARGAR_INBOUND", toStatus: "SUBMITTED", actorId: system.id, note: body.letterNo },
      });
      await this.audit.record(tx, {
        actionType: "PARGAR_INBOUND",
        userId: system.id,
        nextStatus: "SUBMITTED",
        entity: "Inquiry",
        entityId: inquiry.id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { trackingCode, letterNo: body.letterNo },
      });
      return inquiry;
    });

    await runPargarInboundLifecycle({
      mode: "create",
      user: systemAuth,
      inquiry: {
        id: created.id,
        trackingCode: created.trackingCode,
        province: created.province,
        title: created.title,
      },
      start: startLifecycleAfterCreate,
      ensure: ensureLifecycleInstance,
      compensate: (inquiryId) => this.compensateFailedPargarInbound(inquiryId, letterNo),
    });

    return { inquiryId: created.id, trackingCode: created.trackingCode, duplicate: false };
  }

  /** Fail-closed cleanup when lifecycle start fails after inbound insert. Audit logs stay (immutable). */
  private async compensateFailedPargarInbound(inquiryId: string, letterNo: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.pargarMessage.deleteMany({ where: { idempotencyKey: `in:${letterNo}` } });
      await tx.workflowLog.deleteMany({ where: { inquiryId } });
      await tx.slaTimer.deleteMany({ where: { inquiryId } });
      await tx.inquiry.deleteMany({ where: { id: inquiryId } });
    });
  }

  /**
   * OCC claim → Flow Runtime submit → domain mutate.
   * Missing/stale rowVersion never reaches submitForm.
   * Residual window: flow HTTP succeeded but domain mutate fails → 409 FLOW_DOMAIN_DESYNC;
   * retry uses flowDecisionAlreadyApplied to skip duplicate submitForm.
   */
  private async flowThenMutate<T>(
    user: AuthUser,
    id: string,
    meta: RequestMeta,
    inquiry: { id: string; trackingCode: string; province: string; source: string; title: string },
    decision: string,
    formData: Record<string, unknown>,
    comment: string | undefined,
    fn: (tx: Prisma.TransactionClient, row: InquiryRow) => Promise<T>,
    options?: { flowRoleOverride?: string },
  ): Promise<T> {
    return runClaimedFlowDecision({
      claim: () =>
        claimInquiryForFlowDecision(this.prisma, {
          inquiryId: id,
          meta,
          actorId: user.id,
          decision,
        }),
      advanceFlow: () =>
        advanceLifecycleDecision(user, inquiry, decision, formData, comment, {
          flowRoleOverride: options?.flowRoleOverride,
        }),
      mutateDomain: (claimedVersion) => this.mutate(user, id, { ...meta, rowVersion: claimedVersion }, fn),
      onFlowAbort: async (error) => {
        await this.prisma.workflowLog
          .create({
            data: {
              inquiryId: id,
              action: "FLOW_CLAIM_ABORT",
              actorId: user.id,
              note: `${decision}:${error instanceof Error ? error.message : "flow failed"}`,
            },
          })
          .catch(() => undefined);
      },
      onDomainDesync: async (error) => {
        await this.prisma.workflowLog
          .create({
            data: {
              inquiryId: id,
              action: "FLOW_DOMAIN_DESYNC",
              actorId: user.id,
              note: `${decision}:${error instanceof Error ? error.message : "domain failed"}`,
            },
          })
          .catch(() => undefined);
      },
    });
  }

  private async mutate<T>(user: AuthUser, id: string, meta: RequestMeta, fn: (tx: Prisma.TransactionClient, row: InquiryRow) => Promise<T>): Promise<T> {
    if (meta.rowVersion == null || Number.isNaN(meta.rowVersion)) {
      throw new DomainError("نسخه ردیف (If-Match) الزامی است", 409, "VERSION");
    }
    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ status: InquiryStatus; rowVersion: number }[]>`
        SELECT status, "rowVersion" FROM inquiries WHERE id = ${id} FOR UPDATE
      `;
      if (!locked.length) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      if (locked[0].rowVersion !== meta.rowVersion) {
        throw new DomainError("نسخه پرونده کهنه است. صفحه را تازه کنید", 409, "VERSION");
      }
      const row = await tx.inquiry.findUnique({ where: { id }, include: detailInclude });
      if (!row) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
      this.assertView(user, row);
      return fn(tx, row);
    });
    await this.notifications.flushExternal();
    return result;
  }

  private present(
    row: InquiryRow,
    user: AuthUser,
    totalDays: number,
    list: boolean,
    flags?: { expertToExpert?: boolean; withdrawEnabled?: boolean; defaultPublish?: boolean },
  ) {
    const isAssignee = row.assignedExpertId === user.id;
    const locked = row.responses[0]?.approvalStatus === "DRAFT" && !!row.responses[0]?.isLocked;
    const access = (field: FieldName) =>
      fieldAccess({ role: user.role as Role, field, status: row.status, isAssignee, responseLocked: locked });
    const show = <T>(field: FieldName, value: T): T | null => (access(field) === "hidden" ? null : value);
    const national = this.crypto.decrypt(row.nationalCodeEnc);
    const phone = this.crypto.decrypt(row.phoneEnc);
    const seeFullIdentity =
      row.submitterId === user.id || user.role === "DIRECTOR_GENERAL" || (user.role === "LEGAL_EXPERT" && isAssignee);
    const meta = STATUS_META[row.status];
    const level = slaLevel(row.createdAt, row.status, totalDays);
    const remaining = Math.ceil(totalDays - (Date.now() - row.createdAt.getTime()) / 86_400_000);
    const isAuthor = row.submitterId === user.id || row.responses.some((version) => version.expertId === user.id);
    const responseHidden = access("responseText") === "hidden";
    const versions = responseHidden
      ? []
      : row.responses
          .filter((version) => !APPLICANT_ROLES.includes(user.role) || version.approvalStatus === "APPROVED")
          .map((version) => ({
            id: version.id,
            version: version.version,
            text: version.text,
            references: asStrings(version.references),
            approvalStatus: version.approvalStatus,
            returnNote: access("returnNote") === "hidden" ? null : version.returnNote,
            returnReason: access("returnNote") === "hidden" ? null : version.returnReason,
            expertName: version.expert.fullName,
            isLocked: version.isLocked,
            signedAt: version.signedAt,
            signature: access("signature") === "hidden" ? null : version.signature,
            attachments: version.attachments.map(fileBrief),
            createdAt: version.createdAt,
          }));
    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status: row.status,
      statusCode: meta.code,
      statusLabel: APPLICANT_ROLES.includes(user.role) ? meta.publicLabel : meta.label,
      internalStatusLabel: meta.label,
      title: show("title", row.title),
      description: show("description", list && row.description.length > 180 ? `${row.description.slice(0, 180)}…` : row.description),
      category: show("category", { id: row.category.id, name: row.category.name, code: row.category.code }),
      categoryLabel: show("category", CATEGORY_LABELS[(row.category.code as keyof typeof CATEGORY_LABELS) ?? "OTHER"] ?? row.category.name),
      applicantType: show("applicantContact", row.applicantType),
      applicantTypeLabel: show("applicantContact", APPLICANT_TYPE_LABELS[row.applicantType]),
      province: show("applicantContact", row.province),
      phone: show("applicantContact", seeFullIdentity ? phone : maskPhone(phone)),
      contactEmail: show("applicantContact", row.contactEmail),
      nationalCode: show("applicantContact", seeFullIdentity ? national : maskNationalCode(national)),
      personnelCode: show("applicantContact", row.personnelCode),
      submitterName: show("applicantContact", row.submitter.fullName),
      assigneeName: APPLICANT_ROLES.includes(user.role) ? null : row.assignee?.fullName ?? null,
      source: row.source,
      revisionCount: access("revisionCount") === "hidden" ? null : row.revisionCount,
      rowVersion: row.rowVersion,
      publicTitle: show("title", row.publicTitle),
      publicQuestion: show("title", row.publicQuestion),
      publishProposed: user.role === "LEGAL_EXPERT" || user.role === "DIRECTOR_GENERAL" ? row.publishProposed : undefined,
      publicationDefault: user.role === "DIRECTOR_GENERAL" ? flags?.defaultPublish : undefined,
      assignedExpertId: user.role === "LEGAL_EXPERT" || user.role === "DIRECTOR_GENERAL" ? row.assignedExpertId : undefined,
      publishToFaq: row.publishToFaq,
      closeReason: row.closeReason,
      deliveredAt: row.deliveredAt,
      viewCount: row.viewCount,
      usageCount: row.usageCount,
      tags: show("tags", row.tags),
      createdAt: row.createdAt,
      publishedAt: row.publishedAt,
      closedAt: row.closedAt,
      archivedAt: row.archivedAt,
      rejectReason: show("rejectReason", row.rejectReason),
      rejectReasonLabel: show(
        "rejectReason",
        row.rejectReason ? REJECT_REASONS[row.rejectReason as keyof typeof REJECT_REASONS] ?? row.rejectReason : null,
      ),
      rejectNote: show("rejectReason", row.rejectNote),
      rejectedByRole: show("rejectReason", row.rejectedByRole),
      sla: {
        level,
        label: SLA_LEVEL_LABELS[level],
        remainingDays: remaining,
        stepDueAt: row.stepDueAt,
        remindersSent: row.remindersSent,
        breached: !!row.slaBreachedAt,
      },
      hrm: null as null | {
        source: string;
        personnelCode: string;
        orgUnit: string;
        employmentStatus: string;
        note: string;
      },
      attachments: access("attachments") === "hidden" ? [] : row.attachments.map(fileBrief),
      versions,
      fields: {
        responseText: access("responseText"),
        legalReferences: access("legalReferences"),
        returnNote: access("returnNote"),
        rejectReason: access("rejectReason"),
        signature: access("signature"),
        applicantContact: access("applicantContact"),
        hrm: access("hrm"),
      },
      capabilities: capabilities({
        role: user.role,
        status: row.status,
        isAssignee,
        assignedExpertId: row.assignedExpertId,
        inScope: this.inScope(user, row),
        isOwner: row.submitterId === user.id,
        isAuthor,
        responseLocked: locked,
        archived: !!row.archivedAt,
        authenticated: true,
        source: row.source,
        closeReason: row.closeReason,
        expertToExpert: flags?.expertToExpert,
        withdrawEnabled: flags?.withdrawEnabled,
        superseded: row.unpublishReason === "SUPERSEDED",
      }),
      pargarLetterNo: user.role === "ADMIN" || user.role === "LEGAL_EXPERT" || user.role === "DIRECTOR_GENERAL" ? row.pargarLetterNo : null,
    };
  }

  }

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function fileBrief(file: { id: string; fileName: string; fileType: string; fileSize: number; scanStatus: string }) {
  return { id: file.id, fileName: file.fileName, fileType: file.fileType, fileSize: file.fileSize, scanStatus: file.scanStatus };
}

function maskPhone(phone: string): string {
  if (phone.length < 8) return "***********";
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}

function roleApplicant(role: Role): ApplicantType {
  if (role === "STUDENT") return "STUDENT";
  return "CULTURAL";
}

async function nextTrackingCode(tx: Prisma.TransactionClient): Promise<string> {
  const year = currentJalaliYear();
  const id = `inq-${year}`;
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO counters (id, value) VALUES (${id}, 1)
    ON CONFLICT (id) DO UPDATE SET value = counters.value + 1
    RETURNING value
  `;
  return `INQ-${year}-${String(rows[0].value).padStart(6, "0")}`;
}

export type ApplicantDto = {
  categoryCode: string;
  categoryId?: string;
  subject: string;
  description: string;
  applicantType: ApplicantType;
  province: string;
  phone: string;
  nationalCode: string;
  personnelCode?: string;
  contactEmail?: string;
  confirmDuplicate?: boolean;
  acknowledgeDifferent?: boolean;
  differentReason?: string;
  captchaId: string;
  captchaAnswer: string;
};

export type F01Dto = Omit<ApplicantDto, "captchaId" | "captchaAnswer"> & {
  answer: string;
  references?: string[];
  tags?: string[];
};
