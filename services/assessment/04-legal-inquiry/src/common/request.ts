import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import { Request } from "express";
import { Role } from "@lims/shared";

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
  sessionId: string;
}

export interface RequestMeta {
  ip?: string;
  correlationId?: string;
  userAgent?: string;
  idempotencyKey?: string;
  rowVersion?: number;
}

export const IS_PUBLIC = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const ROLES_KEY = "roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user as AuthUser;
});

export function metaOf(req: Request & { correlationId?: string; user?: AuthUser }, body?: { rowVersion?: number }): RequestMeta {
  const header = req.header("if-match");
  const fromHeader = header ? Number(String(header).replace(/"/g, "")) : undefined;
  const forwarded = req.header("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || req.ip,
    correlationId: req.correlationId,
    userAgent: req.header("user-agent") ?? undefined,
    idempotencyKey: req.header("idempotency-key") ?? undefined,
    rowVersion: Number.isFinite(fromHeader) ? fromHeader : body?.rowVersion,
  };
}
