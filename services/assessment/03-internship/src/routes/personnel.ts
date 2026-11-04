import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import {
  enrichAdministrativePersonnelForApi,
  enrichEducationalPersonnelForApi,
} from '../lib/supervisorPersonnelService.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

router.get(
  '/educational',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classesGate = await assertModuleViewAccess(req, 'classes_management');
    const hrGate = classesGate.ok
      ? classesGate
      : await assertModuleViewAccess(req, 'hr_management');
    if (!hrGate.ok) {
      return res.status(hrGate.status).json({ ok: false, message: hrGate.message });
    }
    const coursePermissionId = str(req.query.coursePermissionId);
    const majorGroup = str(req.query.majorGroup);
    const data = await enrichEducationalPersonnelForApi(
      req,
      coursePermissionId || undefined,
      majorGroup || undefined,
    );
    return res.json({ ok: true, data });
  }),
);

router.get(
  '/administrative',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const schoolOrgPath = str(req.query.schoolOrgPath);
    const data = await enrichAdministrativePersonnelForApi(
      req,
      schoolOrgPath || undefined,
    );
    return res.json({ ok: true, data });
  }),
);

export default router;
