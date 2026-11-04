import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  assertModuleViewAccess,
  assertModuleWriteAccess,
} from '../lib/internshipModuleAccess.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import {
  ClassGradeAccessError,
  assertClassGradeAccess,
  loadClassGradeBundle,
  loadClassGradeBundleForActor,
  managerApproveGrades,
  managerReturnGrades,
  managerUnlockSection,
  resolveGradeActorRole,
  saveClassGradeDraft,
  submitClassGrades,
} from '../lib/classGradeFlowService.js';
import {
  listGradeClassesForActor,
  findClassGradeProfileByOperationalClassId,
  type ClassGradeProfileApi,
  type GradeDraftLine,
} from '../lib/classGradeRepo.js';
import { isClassGradeProfileConflictError } from '../lib/classGradeProfileLock.js';
import { autoIssueCertificatesAfterManagerApproval } from '../lib/studentCertificateService.js';
import { resolveClassGradeTimelineByOperationalClassId } from '../lib/classGradeWorkflowTimeline.js';
import {
  buildGradePostCompletionActions,
  requestClassGradePostApprovalRevision,
} from '../lib/classGradePostCompletionService.js';
import {
  buildSidaGradeExportPreview,
  sendClassGradesToSida,
  sidaGradeExportPlanToApi,
} from '../lib/sidaGradeExportService.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function numOrUndef(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseLines(body: Record<string, unknown>): GradeDraftLine[] {
  const raw = body.lines ?? body.students ?? body.grades;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const studentUserId = str(o.studentUserId || o.studentId || o.id);
      if (!studentUserId) return null;
      const sup = o.supervisor && typeof o.supervisor === 'object' ? (o.supervisor as Record<string, unknown>) : null;
      const ws = o.workshop && typeof o.workshop === 'object' ? (o.workshop as Record<string, unknown>) : null;
      let competencyAttained: boolean | null | undefined;
      if (o.competencyAttained !== undefined) {
        competencyAttained =
          o.competencyAttained === null ? null : Boolean(o.competencyAttained);
      } else if (o.nonTechnical === 'failed') {
        competencyAttained = false;
      } else if (o.nonTechnical != null) {
        competencyAttained = o.nonTechnical !== 'failed';
      }
      return {
        studentUserId,
        supervisorTech: numOrUndef(o.supervisorTech ?? o.tech ?? sup?.technicalActivity),
        supervisorReport: numOrUndef(o.supervisorReport ?? o.report ?? sup?.reportQuality),
        supervisorAttendance: numOrUndef(o.supervisorAttendance ?? o.attendance ?? sup?.attendance),
        workshopTech: numOrUndef(o.workshopTech ?? o.wsTech ?? ws?.technicalActivity),
        workshopAttendance: numOrUndef(o.workshopAttendance ?? o.wsAtt ?? ws?.attendance),
        competencyAttained,
      } satisfies GradeDraftLine;
    })
    .filter(Boolean) as GradeDraftLine[];
}

function handleGradeError(res: Response, err: unknown) {
  if (err instanceof ClassGradeAccessError) {
    return res.status(err.status).json({ ok: false, message: err.message });
  }
  if (isClassGradeProfileConflictError(err)) {
    return res.status(409).json({ ok: false, message: err.message });
  }
  throw err;
}

function moduleForActor(role: ReturnType<typeof resolveGradeActorRole>): string {
  if (role === 'manager') return 'grades_management';
  return 'supervisor_grade_entry';
}

router.get(
  '/classes',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const actorRole = resolveGradeActorRole(req);
    if (!actorRole) {
      return res.status(403).json({ ok: false, message: 'نقش کاربر برای ثبت نمره شناسایی نشد.' });
    }
    const viewGate = await assertModuleViewAccess(req, moduleForActor(actorRole));
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }

    const userId = str(req.user?.id);
    const schoolOrgPath = activeSchoolOrgPath(req);

    const scope = str(req.query.scope) === 'kartabl' ? 'kartabl' : 'all';

    const data = await listGradeClassesForActor({
      schoolOrgPath: actorRole === 'manager' ? schoolOrgPath : undefined,
      supervisorUserId: actorRole === 'supervisor' ? userId : undefined,
      workshopExpertUserId: actorRole === 'workshop_expert' ? userId : undefined,
      scope: actorRole === 'manager' ? scope : 'all',
      actorRole,
    });

    return res.json({ ok: true, data: { classes: data, actorRole } });
  }),
);

router.get(
  '/:classId/students',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const actorRole = resolveGradeActorRole(req);
    if (!actorRole) {
      return res.status(403).json({ ok: false, message: 'نقش کاربر برای ثبت نمره شناسایی نشد.' });
    }
    const viewGate = await assertModuleViewAccess(req, moduleForActor(actorRole));
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }

    try {
      const bundle = await loadClassGradeBundleForActor(classId, actorRole, req);
      if (!bundle) return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
      assertClassGradeAccess(
        bundle.class,
        actorRole,
        str(req.user?.id),
        activeSchoolOrgPath(req),
      );
      let profileApi: ClassGradeProfileApi = bundle.profileApi;
      if (actorRole === 'manager' && bundle.profile) {
        try {
          const postCompletion = await buildGradePostCompletionActions(bundle.profile);
          profileApi = { ...profileApi, postCompletion };
        } catch {
          /* ignore enrichment errors */
        }
      }
      return res.json({
        ok: true,
        data: {
          profile: profileApi,
          students: bundle.students,
          actorRole,
          classSummary: bundle.classSummary ?? null,
        },
      });
    } catch (err) {
      if (err instanceof ClassGradeAccessError) {
        return res.status(err.status).json({ ok: false, message: err.message });
      }
      throw err;
    }
  }),
);

router.get(
  '/:classId/timeline',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const actorRole = resolveGradeActorRole(req);
    if (!actorRole) {
      return res.status(403).json({ ok: false, message: 'نقش کاربر برای ثبت نمره شناسایی نشد.' });
    }
    const viewGate = await assertModuleViewAccess(req, moduleForActor(actorRole));
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }

    try {
      const bundle = await loadClassGradeBundleForActor(classId, actorRole, req);
      if (!bundle) return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
      assertClassGradeAccess(
        bundle.class,
        actorRole,
        str(req.user?.id),
        activeSchoolOrgPath(req),
      );
      const timeline = await resolveClassGradeTimelineByOperationalClassId(classId, req);
      if (!timeline) {
        return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
      }
      return res.json({ ok: true, data: timeline });
    } catch (err) {
      if (err instanceof ClassGradeAccessError) {
        return res.status(err.status).json({ ok: false, message: err.message });
      }
      throw err;
    }
  }),
);

router.post(
  '/:classId/save-draft',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const actorRole = resolveGradeActorRole(req);
    if (!actorRole) {
      return res.status(403).json({ ok: false, message: 'نقش کاربر برای ثبت نمره شناسایی نشد.' });
    }
    const writeGate = await assertModuleWriteAccess(req, moduleForActor(actorRole));
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    try {
      const students = await saveClassGradeDraft({
        req,
        operationalClassId: classId,
        actorRole,
        actorUserId: str(req.user?.id),
        schoolOrgPath: activeSchoolOrgPath(req),
        lines: parseLines((req.body || {}) as Record<string, unknown>),
      });
      return res.json({ ok: true, data: { students } });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.post(
  '/:classId/submit',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const actorRole = resolveGradeActorRole(req);
    if (actorRole !== 'supervisor' && actorRole !== 'workshop_expert') {
      return res.status(403).json({ ok: false, message: 'فقط مربی یا کارشناس کارگاه می‌توانند ارسال کنند.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'supervisor_grade_entry');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    try {
      const profile = await submitClassGrades({
        req,
        operationalClassId: classId,
        actorRole,
        actorUserId: str(req.user?.id),
        schoolOrgPath: activeSchoolOrgPath(req),
        lines: parseLines((req.body || {}) as Record<string, unknown>),
      });
      return res.json({ ok: true, data: { profile } });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.post(
  '/:classId/manager/unlock',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    const section = str((req.body as Record<string, unknown>)?.section);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    if (section !== 'supervisor' && section !== 'workshop') {
      return res.status(400).json({ ok: false, message: 'section باید supervisor یا workshop باشد.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'grades_management');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز است.' });
    }

    try {
      const profile = await managerUnlockSection({
        req,
        operationalClassId: classId,
        section,
        actorUserId: str(req.user?.id),
        schoolOrgPath: activeSchoolOrgPath(req),
      });
      return res.json({ ok: true, data: { profile } });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.post(
  '/:classId/manager/return',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    const body = (req.body || {}) as Record<string, unknown>;
    const section = str(body.section);
    const comment = str(body.comment);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    if (section !== 'supervisor' && section !== 'workshop') {
      return res.status(400).json({ ok: false, message: 'section باید supervisor یا workshop باشد.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'grades_management');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    try {
      const profile = await managerReturnGrades({
        req,
        operationalClassId: classId,
        section,
        comment,
        actorUserId: str(req.user?.id),
        schoolOrgPath: activeSchoolOrgPath(req),
      });
      return res.json({ ok: true, data: { profile } });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.post(
  '/:classId/manager/approve',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'grades_management');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    try {
      const profile = await managerApproveGrades({
        req,
        operationalClassId: classId,
        actorUserId: str(req.user?.id),
        schoolOrgPath: activeSchoolOrgPath(req),
        lines: parseLines((req.body || {}) as Record<string, unknown>),
      });
      let certificatesIssued = 0;
      try {
        const certResult = await autoIssueCertificatesAfterManagerApproval({
          req,
          operationalClassId: classId,
        });
        certificatesIssued = certResult.issued.length;
      } catch (certErr) {
        console.warn('[internship] auto certificate issue after manager approve failed', certErr);
      }
      return res.json({ ok: true, data: { profile, certificatesIssued } });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.get(
  '/:classId/post-completion-actions',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'grades_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه به این عملیات دسترسی دارد.' });
    }
    const profile = await findClassGradeProfileByOperationalClassId(classId);
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'پروفایل نمره یافت نشد.' });
    }
    const classCtx = await loadClassGradeBundle(classId, req, 'manager');
    if (!classCtx) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    }
    assertClassGradeAccess(classCtx.class, 'manager', str(req.user?.id), activeSchoolOrgPath(req));
    const actions = await buildGradePostCompletionActions(profile);
    return res.json({ ok: true, data: actions });
  }),
);

router.post(
  '/:classId/request-revision',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'grades_management');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به درخواست ویرایش است.' });
    }

    try {
      const bundle = await loadClassGradeBundle(classId, req, 'manager');
      if (!bundle) return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
      assertClassGradeAccess(bundle.class, 'manager', str(req.user?.id), activeSchoolOrgPath(req));

      const result = await requestClassGradePostApprovalRevision({
        operationalClassId: classId,
        actorUserId: str(req.user?.id),
        reason: (req.body as { reason?: unknown })?.reason,
      });
      if (!result.ok) {
        return res.status(result.status).json({
          ok: false,
          message: result.message,
          code: result.code,
          data: result.actions ?? null,
        });
      }

      const refreshed = await loadClassGradeBundleForActor(classId, 'manager', req);
      return res.json({
        ok: true,
        data: {
          message: result.message,
          deletedCertificates: result.deletedCertificates,
          previousSnapshotVersion: result.previousSnapshotVersion,
          actions: result.actions,
          profile: refreshed
            ? { ...refreshed.profileApi, postCompletion: result.actions }
            : null,
          students: refreshed?.students ?? [],
          classSummary: refreshed?.classSummary ?? null,
        },
      });
    } catch (err) {
      return handleGradeError(res, err);
    }
  }),
);

router.get(
  '/:classId/sida-export',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'grades_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه به ارسال سیدا دسترسی دارد.' });
    }
    const bundle = await loadClassGradeBundle(classId, req, 'manager');
    if (!bundle) return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    assertClassGradeAccess(bundle.class, 'manager', str(req.user?.id), activeSchoolOrgPath(req));
    const plan = await buildSidaGradeExportPreview(classId);
    if (!plan) return res.status(404).json({ ok: false, message: 'پروفایل نمره یافت نشد.' });
    return res.json({ ok: true, data: sidaGradeExportPlanToApi(plan) });
  }),
);

router.post(
  '/:classId/sida-export',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'grades_management');
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه می‌تواند نمره را به سیدا بفرستد.' });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (body.confirm !== true) {
      return res.status(400).json({
        ok: false,
        message: 'ارسال به سیدا فقط بعد از تأیید در پنجرهٔ هشدار انجام می‌شود.',
      });
    }
    const bundle = await loadClassGradeBundle(classId, req, 'manager');
    if (!bundle) return res.status(404).json({ ok: false, message: 'کلاس یافت نشد.' });
    assertClassGradeAccess(bundle.class, 'manager', str(req.user?.id), activeSchoolOrgPath(req));

    const result = await sendClassGradesToSida({
      operationalClassId: classId,
      actorUserId: str(req.user?.id),
    });
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        message: result.message,
        data: result.plan ?? null,
      });
    }
    return res.json({ ok: true, data: result.data });
  }),
);

export default router;
