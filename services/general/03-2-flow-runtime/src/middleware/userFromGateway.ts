import type { Request, Response, NextFunction } from 'express';

export interface GatewayUser {
  id: string;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: GatewayUser | null;
    }
  }
}

/**
 * کاربر از طریق Gateway و با هدرهای X-User-* به سرویس پاس داده می‌شود.
 * احراز هویت و کنترل دسترسی در Gateway انجام شده؛ این سرویس پارامتریک کار می‌کند.
 * اگر هدرها موجود باشند req.user ست می‌شود؛ در غیر این صورت req.user خالی است (مثلاً برای health).
 */
export function userFromGatewayHeaders(req: Request, res: Response, next: NextFunction): void {
  const userId = req.headers['x-user-id'];
  const rolesHeader = req.headers['x-user-roles'];
  const roles = rolesHeader
    ? String(rolesHeader)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
    : [];
  if (userId != null && String(userId).trim() !== '') {
    req.user = {
      id: String(userId).trim(),
      roles,
    };
  } else {
    req.user = null;
  }
  next();
}
