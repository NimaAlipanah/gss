import { Body, Controller, Get, Param, Post, Put, Query, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { createReadStream } from "fs";
import { PrismaService } from "../common/prisma.service";
import { DomainError } from "../common/errors";
import { AuthUser, CurrentUser, metaOf, Public, Roles } from "../common/request";
import { SettingsService, AppSettings } from "../settings/settings.service";
import { AuditService } from "../common/audit.service";
import { InquiryService } from "../inquiry/inquiry.service";
import { SlaService } from "../sla/sla.service";
import { FileService } from "../files/file.service";
import { CryptoService } from "../common/crypto.service";
import { RoleAssignService } from "./roleAssign.service";
import { ReconcileService } from "./reconcile.service";

@Controller("api")
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly inquiries: InquiryService,
    private readonly files: FileService,
    private readonly crypto: CryptoService,
    private readonly sla: SlaService,
    private readonly roleAssign: RoleAssignService,
    private readonly reconcile: ReconcileService,
  ) {}

  @Public()
  @Get("health/live")
  live() {
    return { status: "ok" };
  }

  @Public()
  @Get("health/ready")
  async ready() {
    await this.prisma.$queryRaw`SELECT 1`;
    await this.files.ensureDir();
    const trgmIndex = this.prisma.isTrgmReady() ? "ready" : "missing";
    return {
      status: "ok",
      database: "up",
      uploads: "up",
      trgmIndex,
      search: {
        similarEngine: "jaccard",
        trgmIndex,
        degraded: trgmIndex === "missing",
      },
    };
  }

  @Get("notifications")
  async notifications(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.notification.findMany({
      where: { recipientId: user.id, channel: "IN_APP" },
      orderBy: { sentAt: "desc" },
      take: 40,
    });
    const unread = rows.filter((row) => !row.readAt).length;
    return { unread, items: rows };
  }

  @Post("notifications/:id/read")
  async readOne(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    await this.prisma.notification.updateMany({ where: { id, recipientId: user.id }, data: { readAt: new Date() } });
    return { ok: true };
  }

  @Post("notifications/read-all")
  async readAll(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { recipientId: user.id, channel: "IN_APP", readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  @Public()
  @Get("public/files/:id")
  async publicFile(@Param("id") id: string, @Res() res: Response) {
    const file = await this.files.openPublic(id);
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.name)}"`);
    createReadStream(file.abs).pipe(res);
  }

  @Get("files/:id")
  async download(@CurrentUser() user: AuthUser, @Param("id") id: string, @Res() res: Response) {
    const file = await this.files.open(id, user);
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.name)}"`);
    createReadStream(file.abs).pipe(res);
  }

  @Roles("LEGAL_EXPERT", "DIRECTOR_GENERAL")
  @Get("experts")
  experts() {
    return this.prisma.user.findMany({
      where: { role: "LEGAL_EXPERT", active: true },
      select: { id: true, fullName: true, province: true, scope: true },
    });
  }

  @Roles("ADMIN", "AUDITOR")
  @Get("audit-logs")
  async audits(@Query() query: Record<string, string>) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const where: { entity?: string; actionType?: string; userId?: string; actionAt?: { gte?: Date; lt?: Date } } = {};
    if (query.entity) where.entity = query.entity;
    if (query.action) where.actionType = query.action;
    if (query.userId) where.userId = query.userId;
    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { seq: "desc" },
        skip: (page - 1) * 30,
        take: 30,
        include: { user: { select: { fullName: true, username: true } } },
      }),
    ]);
    return { page, total, items };
  }

  @Roles("ADMIN")
  @Get("admin/users")
  users() {
    return this.prisma.user.findMany({
      where: { username: { not: "system" } },
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        scope: true,
        province: true,
        orgUnit: true,
        active: true,
        personnelCode: true,
      },
    });
  }

  @Roles("ADMIN")
  @Get("admin/roles/catalog")
  roleCatalog() {
    return this.roleAssign.catalog();
  }

  @Roles("ADMIN")
  @Get("admin/roles/provinces")
  roleProvinces() {
    return this.roleAssign.provinces();
  }

  @Roles("ADMIN")
  @Get("admin/roles/assignments")
  roleAssignments() {
    return this.roleAssign.listAssignments();
  }

  @Roles("ADMIN")
  @Get("admin/roles/lookup")
  roleLookup(@Query("nationalCode") nationalCode = "") {
    return this.roleAssign.lookup(nationalCode);
  }

  @Roles("ADMIN")
  @Post("admin/roles/assign")
  async roleAssignPost(
    @CurrentUser() actor: AuthUser,
    @Body() body: { nationalCode?: string; roleKey?: string; orRandId?: string; orPath?: string },
    @Req() req: Request,
  ) {
    if (!body.nationalCode || !body.roleKey) throw new DomainError("کد ملی و نقش الزامی است", 400, "VALIDATION");
    const result = await this.roleAssign.assign({
      nationalCode: body.nationalCode,
      roleKey: body.roleKey,
      orRandId: body.orRandId,
      orPath: body.orPath,
    });
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actionType: "ROLE_CHANGE",
        userId: actor.id,
        entity: "UproProfile",
        entityId: result.person.randId,
        ip: metaOf(req).ip,
        correlationId: metaOf(req).correlationId,
        payload: { branch: result.role.branch, nationalCode: result.person.natcode },
      }),
    );
    return result;
  }

  @Roles("ADMIN")
  @Get("admin/settings")
  getSettings() {
    return this.settings.get().then((value) => ({ ...value, encryption: this.crypto.usingDefaultKey ? "default-dev-key" : "configured" }));
  }

  @Roles("ADMIN")
  @Put("admin/settings")
  async putSettings(@CurrentUser() actor: AuthUser, @Body() body: Partial<AppSettings>, @Req() req: Request) {
    const patch: Partial<AppSettings> = {
      stepHours: clamp(body.stepHours, 1, 240),
      totalDays: clamp(body.totalDays, 1, 365),
      maxReminders: clamp(body.maxReminders, 1, 10),
      idleMinutes: clamp(body.idleMinutes, 5, 240),
      pargarMode: body.pargarMode,
      channels: body.channels,
      maintenanceNote: typeof body.maintenanceNote === "string" ? body.maintenanceNote.slice(0, 300) : undefined,
    };
    if (typeof body.signatureFailNext === "boolean") patch.signatureFailNext = body.signatureFailNext;
    if (typeof body.expertToExpert === "boolean") patch.expertToExpert = body.expertToExpert;
    if (typeof body.defaultPublish === "boolean") patch.defaultPublish = body.defaultPublish;
    if (typeof body.withdrawEnabled === "boolean") patch.withdrawEnabled = body.withdrawEnabled;
    const next = await this.settings.update(patch);
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actionType: "SETTINGS",
        userId: actor.id,
        entity: "Setting",
        entityId: "app",
        ip: metaOf(req).ip,
        correlationId: metaOf(req).correlationId,
        payload: { pargarMode: next.pargarMode, stepHours: next.stepHours },
      }),
    );
    return next;
  }

  @Roles("ADMIN")
  @Get("admin/audit/verify")
  verifyAudit() {
    return this.audit.verifyChain();
  }

  @Roles("ADMIN")
  @Post("admin/outbox/probe")
  async outboxProbe(@CurrentUser() user: AuthUser, @Body() body: { rollback?: boolean }) {
    if (process.env.NODE_ENV === "production") throw new DomainError("این مسیر در محیط تولید نیست", 404, "DISABLED");
    const where = { channel: "SMS" as const, recipientId: user.id, eventCode: "OUTBOX_PROBE" };
    const before = await this.prisma.notification.count({ where });
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.notification.create({
          data: { recipientId: user.id, eventCode: "OUTBOX_PROBE", channel: "SMS", status: "PENDING", title: "آزمایش", body: "نباید بماند" },
        });
        if (body?.rollback) throw new DomainError("بازگشت تراکنش", 409, "ROLLBACK");
      });
    } catch (error) {
      const after = await this.prisma.notification.count({ where });
      if (after !== before) throw new DomainError("ردیف پیامک پس از بازگشت ماند", 500, "OUTBOX");
      if (body?.rollback) return { rolledBack: true, smsRows: after };
      throw error;
    }
    return { rolledBack: false };
  }

  @Roles("ADMIN")
  @Post("admin/sla/tick")
  tick(@Body() body: { now?: string }) {
    if (process.env.NODE_ENV === "production") throw new DomainError("این مسیر در محیط تولید نیست", 404, "DISABLED");
    return this.sla.tick(body?.now ? new Date(body.now) : new Date());
  }

  /** Read-only DB↔Flow diagnose. Safe in all envs (ADMIN). */
  @Roles("ADMIN")
  @Get("admin/reconcile/inquiries/:id")
  reconcileDiagnose(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.reconcile.diagnose(user, id);
  }

  /**
   * Optional ACCEPT flow-ahead heal. Non-prod default; prod needs LIMS_RECONCILE_HEAL=1.
   * Default dry-run. Apply only with `{ "apply": true, "dryRun": false }`.
   */
  @Roles("ADMIN")
  @Post("admin/reconcile/inquiries/:id")
  reconcileHeal(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: { dryRun?: boolean; apply?: boolean },
    @Req() req: Request,
  ) {
    const dryRun = !(body?.apply === true && body?.dryRun === false);
    return this.reconcile.heal(user, id, { dryRun }, metaOf(req));
  }

  @Roles("ADMIN")
  @Get("admin/errors")
  errors() {
    return this.prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  }

  @Roles("ADMIN", "LEGAL_EXPERT")
  @Get("pargar/messages")
  pargar(@CurrentUser() user: AuthUser, @Query("status") status?: string) {
    const where: { status?: never; inquiry?: { assignedExpertId?: string; province?: string } } = {};
    if (status) where.status = status as never;
    if (user.role === "LEGAL_EXPERT") {
      where.inquiry = user.scope === "PROVINCE" ? { province: user.province ?? "" } : { assignedExpertId: user.id };
    }
    return this.prisma.pargarMessage.findMany({
      where: where as never,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { inquiry: { select: { trackingCode: true, status: true, assignedExpertId: true, province: true } } },
    });
  }

  @Post("pargar/messages/:id/retry")
  retry(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.retryPargar(id, user);
  }

  @Post("pargar/messages/:id/cancel")
  cancel(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.cancelPargar(id, user);
  }

  @Public()
  @Post("integrations/pargar/inbound")
  inbound(@Body() body: { letterNo?: string; subject?: string; description?: string; province?: string; apiKey?: string }, @Req() req: Request) {
    return this.inquiries.inboundPargar(body, metaOf(req));
  }
}

function clamp(value: number | undefined, min: number, max: number): number | undefined {
  if (value == null || Number.isNaN(Number(value))) return undefined;
  return Math.min(max, Math.max(min, Number(value)));
}
