import type { Request, Response, NextFunction } from 'express';
import { getApiPrefix } from '../config/services';
import {
  filterInternshipRolesForVocationalSchools,
  filterInternshipStudentRolesForPerson,
  resolveInternshipAccessDenial,
} from '../lib/vocationalSchoolAccess';

function getFullPath(req: Request): string {
  return (req.baseUrl || '') + (req.path || '');
}

/** فقط API سرویس internship — نه SSO `/me/internship` (فرانت internshipAccess را خودش هندل می‌کند). */
export function isInternshipApiRequest(req: Request): boolean {
  const full = getFullPath(req);
  const prefix = `${getApiPrefix()}/internship`;
  return full === prefix || full.startsWith(`${prefix}/`);
}

function personIdFromRequest(req: Request): string {
  return String(req.session?.user?.id ?? '').trim();
}

/**
 * قبل از accessControl و پروکسی:
 * - roles.admin/student → فقط هنرستان
 * - roles.student → علاوه بر آن UPRO سال جاری + پایه ۱۱/۱۲
 */
export function internshipVocationalRolesMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user || !isInternshipApiRequest(req)) {
    next();
    return;
  }

  const before = Array.isArray(req.user.roles) ? [...req.user.roles] : [];
  if (!before.length) {
    next();
    return;
  }

  filterInternshipRolesForVocationalSchools(before)
    .then(async (afterVocational) => {
      const after = await filterInternshipStudentRolesForPerson(personIdFromRequest(req), afterVocational);
      req.user!.roles = after;

      const session = req.session;
      const activeMap = session?.activeRoleByApp;
      const activeInternship = activeMap?.internship;
      if (activeInternship && !after.includes(activeInternship) && session?.activeRoleByApp) {
        delete session.activeRoleByApp.internship;
      }

      const denial = resolveInternshipAccessDenial(before, afterVocational, after);
      if (denial.deny) {
        res.status(403).json({
          ok: false,
          error: 'Forbidden',
          code: denial.code,
          message: denial.message,
        });
        return;
      }

      next();
    })
    .catch((err) => {
      console.error('internshipVocationalRolesMiddleware:', err);
      res.status(503).json({
        ok: false,
        message: 'خطا در بررسی نوع مدرسه برای دسترسی کارورزی.',
      });
    });
}
