import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleWriteAccess, assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import { isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import { isSchoolOrgPath } from '../lib/orgPath.js';
import { orgPathFromRoleNotation } from '../lib/orgPath.js';
import {
  assignGuestStudentByNationalId,
  endGuestStudentMembershipById,
  inquireGuestStudentByNationalId,
  listGuestStudentEventsForHost,
  previewGuestStudentRemovalForHost,
} from '../lib/guestStudentService.js';
import {
  GUEST_STUDENT_ADD_DISABLED_MESSAGE_FA,
  GUEST_STUDENT_ACK_REQUIRED_MESSAGE_FA,
  GUEST_STUDENT_REMOVAL_DISABLED_MESSAGE_FA,
  isGuestStudentLegalProcessAcknowledged,
  loadGuestStudentAddParams,
} from '../lib/guestStudentPolicy.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function assertSchoolManagerSession(req: AuthenticatedRequest): { ok: true } | { ok: false; status: number; message: string } {
  if (!isSchoolLevelStaffSession(req)) {
    return {
      ok: false,
      status: 403,
      message: 'فقط کاربران سطح مدرسه می‌توانند هنرجوی مهمان را مدیریت کنند.',
    };
  }
  const orgPath = orgPathFromRoleNotation(str(req.user?.activeRole));
  if (!orgPath || !isSchoolOrgPath(orgPath)) {
    return {
      ok: false,
      status: 400,
      message:
        'برای افزودن هنرجوی مهمان، در سوییچر نقش باید مدرسهٔ خود را انتخاب کنید — نه نقش ستاد یا استان.',
    };
  }
  return { ok: true };
}

/**
 * GET /guest-students/policy — وضعیت فعال‌سازی از تنظیمات فرایند ثبت محل
 */
router.get(
  '/policy',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const viewGate = await assertModuleViewAccess(req, 'students_directory');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const policy = await loadGuestStudentAddParams();
    return res.json({
      ok: true,
      data: {
        enabled: policy.enabled === true,
        removalEnabled: policy.removalEnabled === true,
        geographicScope: policy.geographicScope,
        originExport: policy.originExport,
        hostImport: policy.hostImport,
        disabledMessageFa: GUEST_STUDENT_ADD_DISABLED_MESSAGE_FA,
      },
    });
  }),
);

/**
 * GET /guest-students/inquiry?nationalId=
 * استعلام هنرجو برای افزودن به‌عنوان مهمان — بدون side-effect
 */
router.get(
  '/inquiry',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const viewGate = await assertModuleViewAccess(req, 'students_directory');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const policy = await loadGuestStudentAddParams();
    if (!policy.enabled) {
      return res.status(403).json({ ok: false, message: GUEST_STUDENT_ADD_DISABLED_MESSAGE_FA });
    }

    const result = await inquireGuestStudentByNationalId(
      req,
      req.query.nationalId ?? req.query.nationalCode,
    );
    if (!result.data) {
      return res.status(result.status).json({ ok: false, message: result.message });
    }
    return res.status(result.status).json({ ok: true, data: result.data });
  }),
);

/**
 * POST /guest-students/assign
 * Body: { nationalId, legalProcessAcknowledged: true } — مسیر میزبان فقط از نشست مدیر
 */
router.post(
  '/assign',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const writeGate = await assertModuleWriteAccess(req, 'students_directory');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    const policy = await loadGuestStudentAddParams();
    if (!policy.enabled) {
      return res.status(403).json({ ok: false, message: GUEST_STUDENT_ADD_DISABLED_MESSAGE_FA });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (!isGuestStudentLegalProcessAcknowledged(body)) {
      return res.status(400).json({
        ok: false,
        code: 'GUEST_ACK_REQUIRED',
        message: GUEST_STUDENT_ACK_REQUIRED_MESSAGE_FA,
      });
    }

    const result = await assignGuestStudentByNationalId(
      req,
      body.nationalId ?? body.nationalCode ?? body.natCode,
    );
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        code: result.code,
        message: result.message,
      });
    }

    return res.status(201).json({
      ok: true,
      data: {
        membershipId: result.membership.id,
        studentUserId: result.membership.student_user_id,
        nationalId: result.membership.national_id,
        academicYear: result.membership.academic_year,
        originSchoolOrgPath: result.membership.origin_school_org_path,
        hostSchoolOrgPath: result.membership.host_school_org_path,
        alreadyAssigned: false,
      },
      message: 'هنرجوی مهمان با موفقیت به هنرستان شما اضافه شد.',
    });
  }),
);

/**
 * GET /guest-students/:id/removal-impact — عواقب حذف؛ بدون side-effect
 */
router.get(
  '/:id/removal-impact',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const viewGate = await assertModuleViewAccess(req, 'students_directory');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const policy = await loadGuestStudentAddParams();
    if (policy.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: GUEST_STUDENT_REMOVAL_DISABLED_MESSAGE_FA });
    }
    const result = await previewGuestStudentRemovalForHost(req, req.params.id);
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, message: result.message });
    }
    return res.json({ ok: true, data: result.impact });
  }),
);

/**
 * GET /guest-students/:id/events — سوابق عضویت برای مدیر هنرستان میزبان
 */
router.get(
  '/:id/events',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const viewGate = await assertModuleViewAccess(req, 'students_directory');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const result = await listGuestStudentEventsForHost(req, req.params.id);
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, message: result.message });
    }
    return res.json({ ok: true, data: result.events });
  }),
);

/**
 * POST /guest-students/:id/end
 * Body: { reason } — فقط مدیر میزبان؛ وضعیت از DB و reason سرور-ساید
 */
router.post(
  '/:id/end',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const session = assertSchoolManagerSession(req);
    if (!session.ok) {
      return res.status(session.status).json({ ok: false, message: session.message });
    }
    const writeGate = await assertModuleWriteAccess(req, 'students_directory');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    const policy = await loadGuestStudentAddParams();
    if (policy.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: GUEST_STUDENT_REMOVAL_DISABLED_MESSAGE_FA });
    }

    const result = await endGuestStudentMembershipById(req, req.params.id, req.body);
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        code: result.code,
        message: result.message,
        data: result.impact || null,
      });
    }

    return res.json({
      ok: true,
      data: {
        membershipId: result.membership.id,
        studentUserId: result.membership.student_user_id,
        status: result.membership.status,
        endedAt: result.membership.ended_at,
        endReason: result.membership.end_reason,
        impact: result.impact,
      },
      message: 'هنرجوی مهمان از فهرست هنرستان شما حذف شد. سوابق در سامانه ماند.',
    });
  }),
);

export default router;
