import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from './auth.js';
import { resolveInternshipEffectiveSessionAccess } from '../lib/vocationalSchoolAccess.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * دفاع در عمق: هنرستان + eligibility هنرجو (سال/پایه UPRO).
 */
export async function enforceVocationalSchoolRoles(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const before = Array.isArray(req.user?.roles) ? [...req.user!.roles!] : [];
  if (!before.length) {
    next();
    return;
  }

  try {
    const personId = str(req.user?.id ?? req.headers['x-user-id']);
    const active = str(req.user?.activeRole ?? req.headers['x-active-role']);
    const result = await resolveInternshipEffectiveSessionAccess({
      personId,
      rolesBefore: before,
      activeRoleHeader: active,
    });

    if (result.denial.deny) {
      res.status(403).json({
        ok: false,
        code: result.denial.code,
        message: result.denial.message,
      });
      return;
    }

    const { roles: after, activeRole: nextActive } = result;

    if (req.user) {
      req.user.roles = after;
      req.user.activeRole = nextActive;
    }

    if (nextActive) {
      req.headers['x-active-role'] = nextActive;
      req.headers['x-user-roles'] = after.join(',');
    } else if (after.length) {
      req.headers['x-user-roles'] = after.join(',');
    }

    next();
  } catch (err) {
    console.error('enforceVocationalSchoolRoles:', err);
    res.status(503).json({
      ok: false,
      message: 'خطا در بررسی نوع مدرسه برای دسترسی کارورزی.',
    });
  }
}
