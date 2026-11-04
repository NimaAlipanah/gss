import type { Request, Response, NextFunction } from 'express';
import { internshipImpersonationMayAccessInternshipApis } from '../lib/internshipGatewayRoles';
import { parentImpersonationMayAccessPreRegisterApis } from '../lib/parentPreRegGatewayRoles';
import { reportCardSessionMayAccessApis } from '../lib/reportCardGatewayRoles';
import { tarazSessionMayAccessApis } from '../lib/tarazGatewayRoles';
import {
  getRuleForPath,
  parentStudentMayAccessBaseEntity,
  userHasAccessToRule,
} from '../services/accessRules';

/** نام هدر مسیر سازمان درخواست (قابل override با env). نقش‌ها از session هستند، نه JWT. */
export const REQUEST_ORGAN_PATH_HEADER = process.env.REQUEST_ORGAN_PATH_HEADER || 'x-organ-path';

function getFullPath(req: Request): string {
  return (req.baseUrl || '') + (req.path || '');
}

function getRequestOrganPath(req: Request): string | null {
  const raw = req.get(REQUEST_ORGAN_PATH_HEADER);
  if (raw == null || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * میدلور کنترل دسترسی (role–API): قانون را از دیتابیس می‌خواند و نقش کاربر را با allowed_roles مقایسه می‌کند.
 * نقش‌های کاربر از session می‌آیند (بدون JWT). از notation نقش با مسیر سازمان (role@organPath) و
 * الگوهای wildcard مسیر پشتیبانی می‌کند. در صورت ارسال هدر X-Organ-Path، مسیر درخواست باید زیرمجموعهٔ
 * مسیر نقش کاربر باشد.
 * باید بعد از authMiddleware اجرا شود. برای درخواست‌های بدون req.user (مسیرهای عمومی) اجازهٔ عبور می‌دهد.
 */
export function accessControlMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next();
  }

  const fullPath = getFullPath(req);
  const method = req.method || 'GET';
  const requestOrganPath = getRequestOrganPath(req);

  getRuleForPath(fullPath, method)
    .then((rule) => {
      if (!rule) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'دسترسی به این مسیر مجاز نیست.',
        });
        return;
      }
      const userRoles = req.user!.roles || [];
      let hasAccess = userHasAccessToRule(
        userRoles,
        rule.allowed_roles || [],
        rule.is_public,
        requestOrganPath
      );
      if (!hasAccess && parentStudentMayAccessBaseEntity(userRoles, fullPath, method, req.query as Record<string, unknown>)) {
        hasAccess = true;
      }
      if (!hasAccess && parentImpersonationMayAccessPreRegisterApis(req, fullPath, method)) {
        hasAccess = true;
      }
      if (!hasAccess && internshipImpersonationMayAccessInternshipApis(req, fullPath, method)) {
        hasAccess = true;
      }
      if (!hasAccess && reportCardSessionMayAccessApis(userRoles, fullPath)) {
        hasAccess = true;
      }
      if (!hasAccess && tarazSessionMayAccessApis(userRoles, fullPath)) {
        hasAccess = true;
      }
      if (!hasAccess) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'شما دسترسی به این مسیر را ندارید.',
        });
        return;
      }
      next();
    })
    .catch((err) => {
      console.error('Access rule lookup error:', err);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'خطا در بررسی دسترسی.',
      });
    });
}
