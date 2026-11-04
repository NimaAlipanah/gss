import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  assertModuleViewAccess,
  assertModuleWriteAccess,
  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
} from '../lib/internshipModuleAccess.js';
import {
  deleteOperationalClassDraft,
  getOperationalClassForSchoolRequest,
  ensureClassificationWorkspace,
  listOperationalClassesForRequest,
  rowToLegacyPrototype,
  rowToLegacyPrototypeEnriched,
  saveOperationalClass,
  softDeleteOperationalClass,
} from '../lib/operationalClassesRepo.js';
import { resolveOperationalClassTimelineById } from '../lib/operationalClassWorkflowTimeline.js';
import { assertOperationalClassDeletable } from '../lib/operationalClassDelete.js';
import { assertClassificationDeleteAllowed } from '../lib/classificationMutationPolicy.js';
import { isSchoolLevelStaffSession } from '../lib/schoolRoster.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function parseSaveBody(body: Record<string, unknown>): {
  id: string;
  className: string;
  coursePermissionId: string;
  studentIds: string[];
  maxStudents: number | undefined;
  saveMode: 'draft' | 'complete';
  wizardStep: number | undefined;
  internalMentorId: string;
  workshopExpertId: string;
  formDataPatch: Record<string, unknown> | undefined;
} {
  const className = str(body.className || body.name);
  const coursePermissionId = str(
    body.coursePermissionId ||
      (body.course && typeof body.course === 'object'
        ? (body.course as Record<string, unknown>).coursePermissionId ||
          (body.course as Record<string, unknown>).id
        : ''),
  );
  const studentIds = Array.isArray(body.studentIds)
    ? body.studentIds.map((x) => str(x)).filter(Boolean)
    : [];
  const id = str(body.id);
  const maxStudents = body.maxStudents != null ? Number(body.maxStudents) : undefined;
  const saveMode = body.saveMode === 'draft' ? 'draft' : 'complete';
  const wizardStep =
    body.wizardStep != null && Number.isFinite(Number(body.wizardStep))
      ? Math.max(0, Math.min(3, Math.trunc(Number(body.wizardStep))))
      : undefined;
  const internalMentorId = str(body.internalMentorId || body.supervisorId);
  const workshopExpertId = str(body.workshopExpertId);
  const formDataPatch =
    body.formData && typeof body.formData === 'object'
      ? (body.formData as Record<string, unknown>)
      : undefined;
  return {
    id,
    className,
    coursePermissionId,
    studentIds,
    maxStudents,
    saveMode,
    wizardStep,
    internalMentorId,
    workshopExpertId,
    formDataPatch,
  };
}

router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const scope = str(req.query.scope);
    if (scope !== 'school') {
      return res.status(400).json({ ok: false, message: 'scope=school الزامی است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'classes_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({
        ok: false,
        message: 'فقط کاربران سطح مدرسه به فهرست کلاس‌ها دسترسی دارند.',
      });
    }
    const data = await listOperationalClassesForRequest(req);
    return res.json({ ok: true, data });
  }),
);

router.post(
  '/workspace',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(
      req,
      'classes_management',
      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
    );
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const operationalClassId = str(body.operationalClassId || body.id);
    const coursePermissionId = str(
      body.coursePermissionId ||
        (body.course && typeof body.course === 'object'
          ? (body.course as Record<string, unknown>).coursePermissionId ||
            (body.course as Record<string, unknown>).id
          : ''),
    );
    const locationScope = str(body.locationScope);

    try {
      const row = await ensureClassificationWorkspace(req, {
        operationalClassId: operationalClassId || undefined,
        coursePermissionId: coursePermissionId || undefined,
        locationScope: locationScope || undefined,
      });
      return res.json({ ok: true, data: await rowToLegacyPrototypeEnriched(row) });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'خطا در آماده‌سازی گردش‌کار کلاس‌بندی';
      const status = message.includes('موتور گردش‌کار') ? 503 : 409;
      return res.status(status).json({ ok: false, message });
    }
  }),
);

router.get(
  '/:id/timeline',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'classes_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const row = await getOperationalClassForSchoolRequest(req, id);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    }
    const timeline = await resolveOperationalClassTimelineById(id, req);
    return res.json({ ok: true, data: timeline });
  }),
);

router.get(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'classes_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const row = await getOperationalClassForSchoolRequest(req, id);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    }
    return res.json({ ok: true, data: await rowToLegacyPrototypeEnriched(row) });
  }),
);

router.post(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(
      req,
      'classes_management',
      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
    );
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const parsed = parseSaveBody(body);
    if (parsed.saveMode !== 'draft' && !parsed.className) {
      return res.status(400).json({ ok: false, message: 'نام کلاس الزامی است.' });
    }
    if (!parsed.coursePermissionId) {
      return res.status(400).json({ ok: false, message: 'مجوز دوره انتخاب نشده است.' });
    }

    try {
      const row = await saveOperationalClass(req, {
        id: parsed.id || undefined,
        className: parsed.className,
        coursePermissionId: parsed.coursePermissionId,
        studentIds: parsed.studentIds,
        maxStudents: parsed.maxStudents,
        saveMode: parsed.saveMode,
        wizardStep: parsed.wizardStep,
        internalMentorId: parsed.internalMentorId || undefined,
        workshopExpertId: parsed.workshopExpertId || undefined,
        formDataPatch: parsed.formDataPatch,
      });
      return res.json({ ok: true, data: await rowToLegacyPrototypeEnriched(row) });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'خطا در ذخیره کلاس';
      const status = message.includes('موتور گردش‌کار') ? 503 : 409;
      return res.status(status).json({ ok: false, message });
    }
  }),
);

router.delete(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(
      req,
      'classes_management',
      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
    );
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({
        ok: false,
        message: 'فقط کاربران سطح مدرسه می‌توانند کلاس را حذف کنند.',
      });
    }

    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }

    const row = await getOperationalClassForSchoolRequest(req, id);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    }

    const gate = assertOperationalClassDeletable(row, str(req.user?.id), {
      allowSchoolStaff: true,
    });
    if (!gate.ok) {
      return res.status(gate.status).json({ ok: false, message: gate.message });
    }

    const deleteGate = await assertClassificationDeleteAllowed({
      operationalClassId: id,
      isDraft: gate.mode === 'hard_draft',
    });
    if (!deleteGate.ok) {
      return res.status(deleteGate.status).json({ ok: false, message: deleteGate.message });
    }

    if (gate.mode === 'hard_draft') {
      await deleteOperationalClassDraft(id);
      return res.json({ ok: true, data: { id, mode: 'hard_draft' } });
    }

    const soft = await softDeleteOperationalClass(
      id,
      str(req.user?.id),
      str(req.user?.activeRole) || 'manager',
    );
    return res.json({
      ok: true,
      data: {
        id,
        mode: 'soft_deleted',
        status: 'deleted',
        staffHoursReconcile: soft.staffHoursReconcile,
      },
    });
  }),
);

export default router;
