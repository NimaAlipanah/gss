import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import {
  listApprovedCoursesForClassification,
  listEligibleStudentsForClassification,
} from '../lib/classClassificationRepo.js';
import { setHttpCacheHeader, shouldBypassHttpCache } from '../lib/redisHttpCache/index.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

router.get(
  '/approved-for-class-creation',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'classes_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const data = await listApprovedCoursesForClassification(req);
    return res.json({ ok: true, data });
  }),
);

router.get(
  '/eligible-students',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'classes_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const coursePermissionId = str(req.query.coursePermissionId);
    if (!coursePermissionId) {
      return res.status(400).json({ ok: false, message: 'coursePermissionId الزامی است.' });
    }
    const excludeClassId = str(req.query.excludeClassId);
    const bypassCache = shouldBypassHttpCache(req);
    const cacheMeta: { fromCache?: boolean } = {};
    const data = await listEligibleStudentsForClassification(req, coursePermissionId, {
      excludeOperationalClassId: excludeClassId || undefined,
      bypassCache,
      cacheMeta,
    });
    setHttpCacheHeader(res, Boolean(cacheMeta.fromCache));
    return res.json({ ok: true, data });
  }),
);

export default router;
