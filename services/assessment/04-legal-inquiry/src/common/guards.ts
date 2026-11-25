import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "../auth/auth.service";
import { IS_PUBLIC, ROLES_KEY } from "./request";
import { DomainError } from "./errors";
import { Role } from "@lims/shared";
import { mockLoginAllowed } from "../config";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest();
    const header = req.headers.authorization as string | undefined;
    // Identity precedence (product contract):
    // - production / AUTH_MODE!=mock: Gateway x-user-id → Bearer → 401
    // - AUTH_MODE=mock (!production): intentional demo Bearer → Gateway → Bearer → 401
    // FE MUST clear leftover lims_token after SSO win (auth.tsx); otherwise mock JWT
    // silently beats Gateway headers and mutations run as the wrong actor.
    if (mockLoginAllowed() && header?.startsWith("Bearer ")) {
      try {
        req.user = await this.auth.verify(header.slice(7));
        return true;
      } catch (error) {
        if (isPublic) return true;
        if (error instanceof DomainError) throw new UnauthorizedException(error.message);
        throw new UnauthorizedException("نشست کاربری معتبر نیست");
      }
    }
    const gatewayUserId = String(req.headers["x-user-id"] ?? "").trim();
    if (gatewayUserId) {
      try {
        const province = String(req.headers["x-lims-province"] ?? req.headers["x-organ-path"] ?? "").trim();
        req.user = await this.auth.fromGateway(
          {
            userId: gatewayUserId,
            rolesHeader: String(req.headers["x-user-roles"] ?? ""),
            activeRole: String(req.headers["x-active-role"] ?? ""),
            username: String(req.headers["x-username"] ?? ""),
            province: province || null,
          },
          {
            ip: req.ip,
            correlationId: req.correlationId,
            userAgent: req.header?.("user-agent") ?? req.headers["user-agent"],
          },
        );
        return true;
      } catch (error) {
        if (isPublic) return true;
        if (error instanceof DomainError) throw new UnauthorizedException(error.message);
        throw new UnauthorizedException("نشست کاربری معتبر نیست");
      }
    }
    if (!header?.startsWith("Bearer ")) {
      if (isPublic) return true;
      throw new UnauthorizedException("برای ادامه، از پنجره خدمات وارد شوید");
    }
    try {
      req.user = await this.auth.verify(header.slice(7));
      return true;
    } catch (error) {
      if (isPublic) return true;
      if (error instanceof DomainError) throw new UnauthorizedException(error.message);
      throw new UnauthorizedException("نشست کاربری معتبر نیست");
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;
    const user = context.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) {
      throw new DomainError("شما مجوز انجام این اقدام را ندارید", 403, "FORBIDDEN");
    }
    return true;
  }
}
