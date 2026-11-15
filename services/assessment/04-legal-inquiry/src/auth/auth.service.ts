import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "crypto";
import { Role } from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { AuditService } from "../common/audit.service";
import { SettingsService } from "../settings/settings.service";
import { DomainError } from "../common/errors";
import { AuthUser, RequestMeta } from "../common/request";
import { MockSsoProvider } from "../integration/adapters";
import { toEnDigits } from "@lims/shared";
import { mockLoginAllowed } from "../config";
import { mapGatewayRole } from "./gateway-role";

@Injectable()
export class AuthService {
  private readonly sso = new MockSsoProvider();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async captcha(): Promise<{ id: string; question: string }> {
    const a = 2 + Math.floor(Math.random() * 7);
    const b = 1 + Math.floor(Math.random() * 8);
    const id = randomUUID();
    await this.prisma.captcha.create({
      data: { id, answer: String(a + b), expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
    });
    const fa = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
    return { id, question: `حاصل جمع ${fa(a)} و ${fa(b)} چند است؟` };
  }

  async consumeCaptcha(id: string, answer: string): Promise<void> {
    const row = await this.prisma.captcha.findUnique({ where: { id } });
    if (!row || row.expiresAt.getTime() < Date.now()) {
      throw new DomainError("کد امنیتی منقضی شده است. یک کد تازه بگیرید", 400, "CAPTCHA");
    }
    await this.prisma.captcha.delete({ where: { id } });
    if (toEnDigits(answer).trim() !== row.answer) {
      throw new DomainError("کد امنیتی نادرست است", 400, "CAPTCHA");
    }
  }

  async login(username: string, meta: RequestMeta): Promise<{ token: string; user: PublicUser }> {
    if (!mockLoginAllowed()) {
      throw new DomainError("ورود آزمایشی غیرفعال است", 404, "SSO_DISABLED");
    }
    const profile = await this.sso.resolve(username);
    if (!profile) throw new DomainError("شناسه ورود معتبر نیست", 401, "SSO");
    const user = await this.prisma.user.findUnique({ where: { username: profile.username } });
    if (!user || !user.active || user.username === "system") {
      throw new DomainError("برای این شناسه نقشی در سامانه فعال نیست", 403, "NO_ROLE");
    }
    const settings = await this.settings.get();
    const now = new Date();
    await this.prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });
    const session = await this.prisma.session.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000),
        lastSeenAt: now,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actionType: "LOGIN",
        userId: user.id,
        entity: "Session",
        entityId: session.id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { username: user.username, source: profile.source },
      }),
    );
    const token = await this.jwt.signAsync({ sub: user.id, sid: session.id });
    return { token, user: this.publicUser(user) };
  }

  async logout(user: AuthUser, meta: RequestMeta): Promise<void> {
    await this.prisma.session.update({ where: { id: user.sessionId }, data: { revokedAt: new Date() } });
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actionType: "LOGOUT",
        userId: user.id,
        entity: "Session",
        entityId: user.sessionId,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: {},
      }),
    );
  }

  async verify(token: string): Promise<AuthUser> {
    let payload: { sub: string; sid: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new DomainError("نشست کاربری معتبر نیست", 401, "SESSION");
    }
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });
    if (!session || session.revokedAt || session.userId !== payload.sub || !session.user.active) {
      throw new DomainError("نشست کاربری پایان یافته است. دوباره وارد شوید", 401, "SESSION");
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new DomainError("نشست کاربری پایان یافته است. دوباره وارد شوید", 401, "SESSION");
    }
    const settings = await this.settings.get();
    const idleMs = settings.idleMinutes * 60 * 1000;
    if (Date.now() - session.lastSeenAt.getTime() > idleMs) {
      await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      throw new DomainError("نشست کاربری به دلیل عدم فعالیت پایان یافته است. دوباره وارد شوید", 401, "IDLE");
    }
    if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
    }
    return {
      id: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      role: session.user.role as Role,
      scope: session.user.scope,
      province: session.user.province,
      sessionId: session.id,
    };
  }

  async fromGateway(
    input: { userId: string; rolesHeader: string; activeRole: string; username: string; province: string | null },
    meta: RequestMeta,
  ): Promise<AuthUser> {
    const mapped = mapGatewayRole({
      activeRole: input.activeRole,
      roles: input.rolesHeader.split(",").map((role) => role.trim()).filter(Boolean),
      province: input.province,
    });
    const id = `sso:${input.userId}`;
    const username = `sso-${input.userId}`;
    const fullName = input.username.trim() || `کاربر ${input.userId}`;
    let user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          id,
          username,
          fullName,
          role: mapped.role,
          scope: mapped.scope,
          province: mapped.province,
          active: true,
        },
      });
    } else if (
      user.role !== mapped.role ||
      user.scope !== mapped.scope ||
      user.province !== mapped.province ||
      user.fullName !== fullName
    ) {
      user = await this.prisma.user.update({
        where: { id },
        data: { role: mapped.role, scope: mapped.scope, province: mapped.province, fullName, active: true },
      });
    }
    if (!user.active) throw new DomainError("برای این شناسه نقشی در سامانه فعال نیست", 403, "NO_ROLE");

    const settings = await this.settings.get();
    const idleMs = settings.idleMinutes * 60 * 1000;
    const now = new Date();
    let session = await this.prisma.session.findFirst({
      where: { userId: user.id, revokedAt: null },
      orderBy: { createdAt: "desc" },
    });
    const stale =
      !session || session.expiresAt.getTime() < now.getTime() || now.getTime() - session.lastSeenAt.getTime() > idleMs;
    if (session && stale) {
      await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: now } });
      session = null;
    }
    if (!session) {
      session = await this.prisma.session.create({
        data: {
          id: randomUUID(),
          userId: user.id,
          expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000),
          lastSeenAt: now,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
      await this.prisma.$transaction((tx) =>
        this.audit.record(tx, {
          actionType: "LOGIN",
          userId: user.id,
          entity: "Session",
          entityId: session!.id,
          ip: meta.ip,
          correlationId: meta.correlationId,
          payload: { username: user!.username, source: "gateway", role: user!.role },
        }),
      );
    } else if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
    }
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role as Role,
      scope: user.scope,
      province: user.province,
      sessionId: session.id,
    };
  }

  async me(user: AuthUser) {
    const row = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!row) throw new DomainError("کاربر یافت نشد", 404, "NOT_FOUND");
    const unread = await this.prisma.notification.count({
      where: { recipientId: user.id, channel: "IN_APP", readAt: null },
    });
    return { ...this.publicUser(row), unread };
  }

  private publicUser(user: {
    id: string;
    username: string;
    fullName: string;
    role: string;
    scope: "NATIONAL" | "PROVINCE";
    province: string | null;
    orgUnit: string | null;
    email: string | null;
    personnelCode: string | null;
  }) {
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role as Role,
      scope: user.scope,
      province: user.province,
      orgUnit: user.orgUnit,
      email: user.email,
      personnelCode: user.personnelCode,
    };
  }
}

interface PublicUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
  orgUnit: string | null;
  email: string | null;
  personnelCode: string | null;
}
