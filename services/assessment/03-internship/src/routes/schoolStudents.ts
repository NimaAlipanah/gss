import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { isSchoolLevelStaffSession, listSchoolRosterUsers } from '../lib/schoolRoster.js';
import { isSchoolOrgPath } from '../lib/orgPath.js';
import { orgPathFromRoleNotation } from '../lib/orgPath.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * GET /school-students — فهرست هنرجویان مدرسهٔ نقش فعال (برای لیست هنرجویان مدیر)
 */
router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({
        ok: false,
        message: 'فقط کاربران سطح مدرسه به فهرست هنرجویان دسترسی دارند.',
      });
    }

    const orgPath = orgPathFromRoleNotation(str(req.user?.activeRole));
    if (!orgPath || !isSchoolOrgPath(orgPath)) {
      return res.status(400).json({
        ok: false,
        message:
          'برای مشاهدهٔ فهرست هنرجویان، در سوییچر نقش باید مدرسهٔ خود را انتخاب کنید — نه نقش ستاد یا استان.',
        activeRole: str(req.user?.activeRole),
      });
    }

    const data = await listSchoolRosterUsers(req);
    return res.json({ ok: true, data });
  }),
);

export default router;
