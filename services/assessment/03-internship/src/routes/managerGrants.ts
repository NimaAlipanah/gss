import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess, assertModuleWriteAccess } from '../lib/internshipModuleAccess.js';
import {
  assignManagerGrantByNationalId,
  endManagerGrantForHost,
  inquireManagerGrantByNationalId,
  listManagerGrantEventsForHost,
  previewManagerGrantRemovalForHost,
} from '../lib/managerGrantService.js';
import { isSchoolOrgPath, orgPathFromRoleNotation } from '../lib/orgPath.js';
import { isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import {
  loadManagerCadreGrantParams,
  MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA,
  MANAGER_CADRE_GRANT_REMOVAL_DISABLED_MESSAGE_FA,
} from '../lib/managerGrantPolicy.js';
import { isManagerCadreGrantOpen } from '../lib/internshipRuntimePolicies.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function assertSchoolManagerSession(
  req: AuthenticatedRequest,
): { ok: true } | { ok: false; status: number; message: string } {
  if (!isSchoolLevelStaffSession(req)) {
    return {
      ok: false,
      status: 403,
      message: 'فقط کاربران سطح مدرسه می‌توانند نیروی انسانی را دستی اضافه کنند.',
    };
  }
  const fromRole = req.user?.role?.orgPath;
  const path = Array.isArray(fromRole) && fromRole[0]
    ? str(fromRole[0])
    : orgPathFromRoleNotation(str(req.user?.activeRole));
  if (!isSchoolOrgPath(path)) {
    return {
      ok: false,
      status: 403,
      message: 'برای افزودن دستی، در سوییچر نقش باید مدرسهٔ خود را انتخاب کنید.',
    };
  }
  return { ok: true };
}

/** GET /manager-grants/policy */
router.get(
  '/policy',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const params = await loadManagerCadreGrantParams();
    const open = isManagerCadreGrantOpen(params);
    return res.json({
      ok: true,
      data: {
        enabled: open,
        removalEnabled: params.removalEnabled === true,
        allowEducational: params.enabled === true && params.allowEducational === true,
        allowAdministrative: params.enabled === true && params.allowAdministrative === true,
        disabledMessageFa: open ? '' : MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA,
      },
    });
  }),
);

/** GET /manager-grants/inquiry?nationalId= */
router.get(
  '/inquiry',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadManagerCadreGrantParams();
    if (!isManagerCadreGrantOpen(params)) {
      return res.status(403).json({ ok: false, message: MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA });
    }
    const result = await inquireManagerGrantByNationalId(req, req.query.nationalId);
    if (!result.data) return res.status(result.status).json({ ok: false, message: result.message });
    return res.json({ ok: true, data: result.data });
  }),
);

/** POST /manager-grants/assign — مسیر مدرسه از نشست است، نه از body */
router.post(
  '/assign',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'hr_management');
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadManagerCadreGrantParams();
    if (!isManagerCadreGrantOpen(params)) {
      return res.status(403).json({ ok: false, message: MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA });
    }
    const result = await assignManagerGrantByNationalId(req, {
      nationalId: req.body?.nationalId,
      cadreKind: req.body?.cadreKind,
      positionCode: req.body?.positionCode,
      responsibilityAcknowledged: req.body?.responsibilityAcknowledged,
    });
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, message: result.message, code: result.code });
    }
    return res.json({
      ok: true,
      data: result.membership,
      alreadyAssigned: result.alreadyAssigned,
      message: result.alreadyAssigned
        ? 'این شخص برای سال جاری قبلاً به‌صورت دستی اضافه شده است.'
        : 'به فهرست نیروی انسانی همین هنرستان اضافه شد. ابلاغ و دستمزد جدیدی ساخته نمی‌شود.',
    });
  }),
);

/** GET /manager-grants/events?personnelId=&limit= — سوابق همین هنرستان؛ مدرسه از نشست است */
router.get(
  '/events',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const events = await listManagerGrantEventsForHost(req, {
      personnelId: req.query.personnelId,
      limit: req.query.limit,
    });
    return res.json({ ok: true, data: events });
  }),
);

/** GET /manager-grants/removal-impact?personnelId= */
router.get(
  '/removal-impact',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadManagerCadreGrantParams();
    if (params.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: MANAGER_CADRE_GRANT_REMOVAL_DISABLED_MESSAGE_FA });
    }
    const result = await previewManagerGrantRemovalForHost(req, req.query.personnelId);
    if (!result.ok) return res.status(result.status).json({ ok: false, message: result.message });
    return res.json({ ok: true, data: result.impact });
  }),
);

/** POST /manager-grants/end — ردیف پاک نمی‌شود؛ مدرسه از نشست است */
router.post(
  '/end',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'hr_management');
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadManagerCadreGrantParams();
    if (params.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: MANAGER_CADRE_GRANT_REMOVAL_DISABLED_MESSAGE_FA });
    }
    const result = await endManagerGrantForHost(req, req.body?.personnelId, req.body);
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        message: result.message,
        code: result.code,
        data: result.impact || null,
      });
    }
    return res.json({
      ok: true,
      data: { membership: result.membership, impact: result.impact },
      message: 'از فهرست دستی همین هنرستان خارج شد. سابقه و جزئیات برای گزارش باقی ماند.',
    });
  }),
);

export default router;
