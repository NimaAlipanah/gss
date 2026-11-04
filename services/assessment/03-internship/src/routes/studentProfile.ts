import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { getStudentSelfProfile } from '../lib/schoolRoster.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isStudentSession(req: AuthenticatedRequest): boolean {
  const activeRole = str(req.user?.activeRole).toLowerCase();
  if (activeRole.startsWith('roles.student@')) return true;
  return req.user?.roles?.some((r) => str(r).toLowerCase().startsWith('roles.student@')) ?? false;
}

/**
 * GET /student-profile/me — رشته، پایه، کد هنرجو و سایر فیلدهای نمایشی هنرجو
 */
router.get(
  '/me',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({
        ok: false,
        message: 'این مسیر فقط برای هنرجو در دسترس است.',
      });
    }

    const data = await getStudentSelfProfile(req);
    if (!data) {
      return res.status(404).json({
        ok: false,
        message: 'پروفایل هنرجو یافت نشد.',
      });
    }

    return res.json({ ok: true, data });
  }),
);

export default router;
