import type { Request, Response, NextFunction } from 'express';
import { ensureInternshipGatewayRoles } from '../lib/internshipGatewayRoles';
import { ensureParentGatewayRoles } from '../lib/parentPreRegGatewayRoles';
import { ensurePtaImpersonationGatewayRoles } from '../lib/ptaGatewayRoles';
import { isPartnerApiPublicPath } from '../lib/partnerApiPaths';
import { isPublicInternshipOpenBadgePath } from '../lib/internshipOpenBadgePaths';

/** مسیرهایی که بدون session معتبر قابل دسترسی‌اند (whitelist). */
const PUBLIC_PATHS = new Set([
  '/api/v1/sso/login',
  '/api/v1/sso/refresh',
  '/api/v1/sso/auth-config',
]);

/** لیست workspace و بارگذاری اسپک فرانت — بدون سشن (فقط GET روی /specs). */
function isPublicSpecKernelExecSpecsPath(fullPath: string): boolean {
  return /^\/api\/v1\/idp-spec-kernel-exec\/specs(?:\/workspaces|(?:\/[^/]+)?)?$/i.test(fullPath);
}

function isPublicPath(fullPath: string, method?: string): boolean {
  if (PUBLIC_PATHS.has(fullPath)) return true;
  if (isPublicSpecKernelExecSpecsPath(fullPath)) return true;
  /** Partner M2M APIs — ESP entry; upstream validates Bearer partner token */
  if (isPartnerApiPublicPath(fullPath)) return true;
  /** Platform Touch — مسیر عمومی Open Badge کارورزی (فقط GET/HEAD). */
  const verb = String(method || 'GET').toUpperCase();
  if ((verb === 'GET' || verb === 'HEAD') && isPublicInternshipOpenBadgePath(fullPath)) return true;
  return /^\/api\/v1\/sso\/external\/[a-z0-9-]+\/(?:start|callback)$/i.test(fullPath);
}

export interface AuthUser {
  userId: number;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function getFullPath(req: Request): string {
  // originalUrl پایدارتر از baseUrl+path است (پروکسی/mount).
  const fromOriginal = String(req.originalUrl || '').split('?')[0] || '';
  if (fromOriginal) return fromOriginal;
  return (req.baseUrl || '') + (req.path || '');
}

/**
 * میدلور احراز هویت: برای مسیرهای غیرعمومی session را از Redis می‌خواند
 * (همان store سرویس SSO)، و req.user را از session.user پر می‌کند.
 * برای مسیرهای whitelist فقط next() می‌زند.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const fullPath = getFullPath(req);
  const mountedPath = String(req.path || '').split('?')[0] || '';
  if (
    isPublicPath(fullPath, req.method) ||
    (mountedPath && isPublicPath(mountedPath, req.method))
  ) {
    return next();
  }

  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }

  const baseRoles = ensureParentGatewayRoles(
    Array.isArray(sessionUser.roles) ? sessionUser.roles : [],
    req.session,
  );
  const roles = ensurePtaImpersonationGatewayRoles(
    ensureInternshipGatewayRoles(baseRoles, req.session),
    req.session,
  );
  req.user = {
    userId: sessionUser.id,
    roles,
  };
  if (req.session?.user && roles !== sessionUser.roles) {
    req.session.user.roles = roles;
  }
  next();
}
