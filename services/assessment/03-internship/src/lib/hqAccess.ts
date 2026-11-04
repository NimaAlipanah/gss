import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { Response, NextFunction } from 'express';

const HQ_ORG_PREFIX = 'IR2O2';

function roleBranch(notation: string): string {
  return String(notation || '').split('@')[0]?.trim() ?? '';
}

function orgPathFromNotation(notation: string): string {
  const idx = notation.indexOf('@');
  return idx < 0 ? '' : notation.slice(idx + 1).trim();
}

export function isInternshipAppManager(req: AuthenticatedRequest): boolean {
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const branch = roleBranch(r).toLowerCase();
    const org = orgPathFromNotation(r);
    if (!branch.includes('app-manager') && branch !== 'apps.internship.roles.app-manager') return false;
    return !org || org.startsWith(HQ_ORG_PREFIX);
  });
}

export function requireInternshipAppManager(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user?.id) {
    res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    return;
  }
  if (!isInternshipAppManager(req)) {
    res.status(403).json({ ok: false, message: 'فقط مدیر اپ کارورزی (ستاد) مجاز است.' });
    return;
  }
  next();
}

export function isInternshipHqExpert(req: AuthenticatedRequest): boolean {
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const branch = roleBranch(r).toLowerCase();
    const org = orgPathFromNotation(r);
    if (branch !== 'apps.internship.roles.hq') return false;
    return !org || org.startsWith(HQ_ORG_PREFIX);
  });
}

