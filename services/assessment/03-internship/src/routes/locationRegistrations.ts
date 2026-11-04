import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleWriteAccess, assertModuleViewAccess, MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../lib/internshipModuleAccess.js';
import { userCanViewInternshipMonitoring } from '../lib/internshipMonitoringScope.js';
import { normalizeOrgPath, orgPathFromRoleNotation, orgPathWithinScope } from '../lib/orgPath.js';
import {
  applyManagerDecision,
  findById,
  findByStudentUserId,
  listBySchoolOrgPath,
  listCurrentByStudentUserId,
  upsertLocationRegistration,
  type LocationRegistrationRow,
} from '../lib/locationRegistrationsRepo.js';
import { buildLocationApprovalPrintData } from '../lib/locationPrintData.js';
import { resolveManagerDisplayName } from '../lib/locationApprovalPresentation.js';
import { buildIntroductionLetterPrintData } from '../lib/locationIntroductionLetter.js';
import {
  isIntroductionLetterEnabledInDoc,
  loadInternshipLaunchPhasesDocument,
} from '../lib/internshipLaunchPhases.js';
import { fetchOrganDetailsByPathsMap, fetchOrganNamesByPathsMap } from '../lib/baseEntityClient.js';
import { enrichLocationFormDataWithCourseHint } from '../lib/locationRegistrationCourseHint.js';
import {
  applySchoolGenderToFormData,
  schoolStudentGenderFromOrganDetails,
} from '../lib/schoolOrganGender.js';
import { enrichLocationFormDataWithRegistrantGender } from '../lib/locationRegistrantGender.js';
import { findInsideSchoolPermitForMajor, resolveInsideSchoolPermitEligibility } from '../lib/classClassificationRepo.js';
import { normalizeInternshipInstant } from '../lib/internshipTehranTime.js';
import { resolveSchoolWorkplaceSnapshot } from '../lib/schoolWorkplaceSnapshot.js';
import {
  markRegistrationAddedToWorkplaceBank,
  upsertWorkplaceFromApprovedRegistration,
} from '../lib/workplacesRepo.js';
import { linkExperiencesToBankWorkplace } from '../lib/workplaceExperiencesRepo.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from '../lib/locationFlowKeys.js';
import {
  assertLocationWorkflowViewAccess,
  attachWorkflowToPrototype,
  mapLocationWorkflowPresentation,
} from '../lib/locationWorkflowPresentation.js';
import { resolveLocationRegistrationTimeline } from '../lib/locationWorkflowTimeline.js';
import { assertFlowAvailability } from '../lib/internshipReviewGate.js';
import { assertStudentLocationStatusTransition } from '../lib/locationRegistrationStatusGuard.js';
import { assertGuestInternshipActor, resolveGuestHostPlacement } from '../lib/guestStudentService.js';
import { normalizeLocationFormData } from '../lib/internshipFormDataNormalize.js';
import { listSchoolRosterUsers } from '../lib/schoolRoster.js';
import {
  bootstrapLocationFlowWorkspace,
  cancelLocationFlowInstance,
  driveManagerLocationAssignment,
  driveManagerLocationDecision,
  resolveManagerLocationFlowDecision,
  driveStudentLocationSubmission,
  reloadLocationRow,
} from '../lib/locationRegistrationFlowService.js';
import {
  applyManagerPostApprovalLocationRevision,
  buildLocationPostCompletionActions,
} from '../lib/locationPostCompletionService.js';

const router: IRouter = Router();

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function activeOrgPath(req: AuthenticatedRequest): string {
  const fromRole = req.user?.role?.orgPath;
  if (Array.isArray(fromRole) && fromRole[0]) return normalizeOrgPath(fromRole[0]);
  return normalizeOrgPath(orgPathFromRoleNotation(str(req.user?.activeRole)));
}

function isStudentSession(req: AuthenticatedRequest): boolean {
  const active = str(req.user?.activeRole).toLowerCase();
  if (active.includes('student') || active.includes('roles.student')) return true;
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const lower = str(r).toLowerCase();
    return lower.includes('roles.student') || (lower.includes('student') && lower.includes('@'));
  });
}

function isSchoolManagerSession(req: AuthenticatedRequest): boolean {
  return req.user?.role?.level === 'school' && !isStudentSession(req);
}

function rowToPrototype(row: LocationRegistrationRow): Record<string, unknown> {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  const wizardStepRaw = (fd as Record<string, unknown>).wizardStep;
  const wizardStep =
    typeof wizardStepRaw === 'number' && Number.isFinite(wizardStepRaw)
      ? wizardStepRaw
      : typeof wizardStepRaw === 'string' && wizardStepRaw.trim() !== ''
        ? Number(wizardStepRaw)
        : undefined;
  const createdAt = normalizeInternshipInstant(row.created_at) || '';
  const updatedAt = normalizeInternshipInstant(row.updated_at) || '';
  return {
    ...fd,
    nationalId: str(fd.nationalId) || str(fd.natCode),
    natCode: str(fd.natCode) || str(fd.nationalId),
    id: row.id,
    studentId: row.student_user_id,
    studentName: row.student_name,
    province: row.province || fd.province,
    region: row.region || fd.region,
    school: row.school || fd.school,
    schoolOrgPath: row.school_org_path || fd.schoolOrgPath,
    orgName: row.org_name || fd.orgName,
    orgType: row.org_type || fd.orgType,
    status: row.status,
    assignedByManager: row.assigned_by_manager,
    managerDecisionBy: row.manager_decision_by,
    managerDecisionAt: row.manager_decision_at,
    managerDecisionNote: row.manager_decision_note,
    correctionNote: row.correction_note,
    rejectionNote: row.rejection_note,
    flowKey: row.flow_key || LOCATION_REGISTRATION_FLOW_KEY,
    flowInstanceId: row.flow_instance_id,
    currentNode: row.current_node,
    trackingCode: row.tracking_code || fd.approvalCode,
    wizardStep: Number.isFinite(wizardStep) ? wizardStep : undefined,
    createdAt,
    updatedAt,
  };
}

async function locationResponseData(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
): Promise<Record<string, unknown>> {
  return attachWorkflowToPrototype(req, row, rowToPrototype(row));
}

function payloadToUpsert(
  body: Record<string, unknown>,
  req: AuthenticatedRequest,
  status: 'draft' | 'submitted',
  overrides?: { studentUserId?: string; studentName?: string; assignedByManager?: boolean },
): Parameters<typeof upsertLocationRegistration>[0] {
  const fd = normalizeLocationFormData({ ...body });
  delete fd.id;
  delete fd.submitMode;
  delete fd.status;
  const schoolPath = activeOrgPath(req);
  // province/region = محل گذراندن کارورزی (ممکن است با محل هنرستان فرق کند — مهمان)
  // schoolOrgPath = هنرستان مبدأ هنرجو؛ همیشه مقصد بررسی مدیر همان مدرسه است (تا زمان انتقال مهمان بین مدارس)
  return {
    id: isUuid(body.id) ? String(body.id) : undefined,
    studentUserId: str(overrides?.studentUserId || req.user?.id),
    studentName: str(overrides?.studentName || body.studentName || fd.studentName),
    schoolOrgPath: schoolPath,
    school: str(body.school || fd.school),
    province: str(body.province || fd.province),
    region: str(body.region || fd.region),
    status,
    orgName: str(body.orgName || fd.orgName),
    orgType: str(body.orgType || fd.orgType || 'private'),
    assignedByManager: overrides?.assignedByManager ?? Boolean(body.assignedByManager),
    formData: fd,
  };
}

async function payloadToUpsertWithCourseHint(
  body: Record<string, unknown>,
  req: AuthenticatedRequest,
  status: 'draft' | 'submitted',
  overrides?: { studentUserId?: string; studentName?: string; assignedByManager?: boolean },
): Promise<Parameters<typeof upsertLocationRegistration>[0]> {
  const base = payloadToUpsert(body, req, status, overrides);
  base.formData = await enrichLocationFormDataWithCourseHint(base.formData, {
    schoolOrgPath: base.schoolOrgPath,
    school: base.school,
    province: base.province,
    region: base.region,
  });
  const organDetails = await fetchOrganDetailsByPathsMap(req, [base.schoolOrgPath]);
  base.formData = applySchoolGenderToFormData(
    base.formData,
    schoolStudentGenderFromOrganDetails(organDetails[base.schoolOrgPath]),
  );
  base.formData = await enrichLocationFormDataWithRegistrantGender(base.formData);
  return base;
}

router.get('/', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const scope = str(req.query.scope) || 'mine';
  const userId = str(req.user?.id);

  if (scope === 'school') {
    if (!isSchoolManagerSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه به فهرست محل‌های مدرسه دسترسی دارد.' });
    }
    const schoolPath = activeOrgPath(req);
    const rows = await listBySchoolOrgPath(schoolPath);
    return res.json({ ok: true, data: rows.map(rowToPrototype) });
  }

  const rows = await listCurrentByStudentUserId(userId);
  const data = await Promise.all(
    rows.map(async (row) => attachWorkflowToPrototype(req, row, rowToPrototype(row))),
  );
  return res.json({ ok: true, data });
}));

router.post('/', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  if (!isStudentSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند محل کارآموزی خود را ثبت کند.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const submitMode = str(body.submitMode || body.status || 'submit');
  const status = submitMode === 'draft' ? 'draft' : 'submitted';

  const existing = await findByStudentUserId(str(req.user?.id));
  const statusGate = assertStudentLocationStatusTransition(
    existing?.status ?? null,
    status,
  );
  if (!statusGate.ok) {
    return res.status(409).json({ ok: false, message: statusGate.message });
  }

  const upsertInput = await payloadToUpsertWithCourseHint(body, req, status);
  const guestHost = await resolveGuestHostPlacement(str(req.user?.id));
  if (guestHost) {
    upsertInput.schoolOrgPath = guestHost.hostSchoolOrgPath;
    if (guestHost.hostSchoolName) upsertInput.school = guestHost.hostSchoolName;
  }
  upsertInput.eventMeta = { actorUserId: str(req.user?.id), actorRole: 'student' };

  let saved = await upsertLocationRegistration(upsertInput);

  if (status === 'draft') {
    return res.json({ ok: true, data: await locationResponseData(req, saved) });
  }

  const avail = await assertFlowAvailability(LOCATION_REGISTRATION_FLOW_KEY);
  if (!avail.ok) {
    if (status === 'submitted') {
      return res.json({
        ok: true,
        data: await locationResponseData(req, saved),
        warning: avail.message,
      });
    }
    return res.status(avail.status).json({ ok: false, message: avail.message });
  }

  const flowBootstrap = await bootstrapLocationFlowWorkspace(
    req,
    saved,
    upsertInput.formData,
    'STUDENT',
    { skipFlowDraftSave: status === 'submitted' },
  );
  if (flowBootstrap.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    if (status === 'submitted') {
      return res.json({
        ok: true,
        data: await locationResponseData(req, saved),
        warning: 'موتور گردش‌کار در دسترس نیست؛ ثبت نهایی ذخیره شد ولی گردش کار هنوز شروع نشده است.',
      });
    }
    return res.status(503).json({
      ok: false,
      message: 'موتور گردش‌کار در دسترس نیست. لطفاً flow-runtime را بررسی کنید و دوباره تلاش کنید.',
    });
  }
  if (!flowBootstrap.instanceId) {
    if (status === 'submitted') {
      return res.json({
        ok: true,
        data: await locationResponseData(req, saved),
        warning: flowBootstrap.error || 'شروع گردش‌کار ثبت محل کارورزی ناموفق بود.',
      });
    }
    return res.status(503).json({
      ok: false,
      message: flowBootstrap.error || 'شروع گردش‌کار ثبت محل کارورزی ناموفق بود.',
    });
  }

  saved = (await reloadLocationRow(saved.id)) ?? saved;

  let flowWarning: string | undefined;
  if (status === 'submitted') {
    try {
      await driveStudentLocationSubmission(req, flowBootstrap.instanceId, saved, upsertInput.formData);
      saved = (await reloadLocationRow(saved.id)) ?? saved;
    } catch (flowErr) {
      console.error('[location-registrations] driveStudentLocationSubmission failed:', flowErr);
      flowWarning =
        'ثبت نهایی ذخیره شد، اما پیش‌برد گردش‌کار به مدیر کامل نشد. در صورت نیاز دوباره «ارسال به مدیر» را بزنید یا با پشتیبانی تماس بگیرید.';
    }
  }

  return res.json({
    ok: true,
    data: await locationResponseData(req, saved),
    ...(flowWarning ? { warning: flowWarning } : {}),
  });
}));

router.post('/assign', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'location_review', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) {
    return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
  }
  if (!isSchoolManagerSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به تعیین محل کارآموزی است.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const studentUserId = str(body.studentId || body.studentUserId);
  if (!studentUserId) {
    return res.status(400).json({ ok: false, message: 'شناسه هنرجو الزامی است.' });
  }

  const decisionMode =
    str(body.decisionMode) === 'inside_school_classify' ? 'inside_school_classify' : 'standard';

  const roster = await listSchoolRosterUsers(req);
  const rosterIds = new Set(
    roster.map((u) => str(u.userId || u.id || u.personId)).filter(Boolean),
  );
  if (!rosterIds.has(studentUserId)) {
    return res.status(403).json({
      ok: false,
      message: 'این هنرجو در فهرست دانش‌آموزان مدرسهٔ شما نیست.',
    });
  }

  const guestActor = await assertGuestInternshipActor(activeOrgPath(req), studentUserId);
  if (!guestActor.ok) {
    return res.status(guestActor.status).json({ ok: false, message: guestActor.message });
  }

  const upsertInput = await payloadToUpsertWithCourseHint(body, req, 'submitted', {
    studentUserId,
    studentName: str(body.studentName),
    assignedByManager: true,
  });
  upsertInput.eventMeta = { actorUserId: str(req.user?.id), actorRole: 'manager' };

  const avail = await assertFlowAvailability(LOCATION_REGISTRATION_FLOW_KEY);
  if (!avail.ok) {
    return res.status(avail.status).json({ ok: false, message: avail.message });
  }

  let saved = await upsertLocationRegistration(upsertInput);
  const flowBootstrap = await bootstrapLocationFlowWorkspace(req, saved, upsertInput.formData, 'MANAGER_NO_LOCATION');
  if (flowBootstrap.instanceId) {
    saved = (await reloadLocationRow(saved.id)) ?? saved;
  }

  const managerUserId = str(req.user?.id);
  const managerName = await resolveManagerDisplayName(managerUserId, {
    managerName: str(body.managerName) || str(req.headers['x-user-name']),
  });

  const schoolPath = activeOrgPath(req);
  let insideSchoolPermit: { coursePermissionId: string; planTitle?: string } | null = null;
  let schoolDisplayName = str(saved.school);
  let schoolSnapshot = null;
  if (decisionMode === 'inside_school_classify') {
    const fd =
      saved.form_data && typeof saved.form_data === 'object'
        ? (saved.form_data as Record<string, unknown>)
        : {};
    const studentMajor = str(fd.major) || str(body.major) || str(body.majorCode);
    const studentMajorTitle = str(fd.majorTitle) || str(body.majorTitle);
    const permit = await findInsideSchoolPermitForMajor(req, studentMajor, studentMajorTitle);
    if (permit) {
      insideSchoolPermit = {
        coursePermissionId: permit.coursePermissionId,
        planTitle: permit.planTitle,
      };
    }
    schoolSnapshot = await resolveSchoolWorkplaceSnapshot(req, schoolPath);
    schoolDisplayName = str(schoolSnapshot?.schoolName) || schoolDisplayName;
    if (!schoolSnapshot?.orgAddress) {
      const organNames = await fetchOrganNamesByPathsMap(req, [schoolPath]);
      schoolDisplayName = str(organNames[schoolPath]) || schoolDisplayName;
    }
  }

  const approved = await applyManagerDecision({
    id: saved.id,
    status: 'approved',
    managerUserId,
    note:
      str(body.note) ||
      (decisionMode === 'inside_school_classify'
        ? 'تعیین محل کارورزی داخل هنرستان توسط مدیر'
        : 'تعیین محل کارورزی خارج هنرستان توسط مدیر'),
    managerName,
    decisionMode,
    insideSchoolPermit,
    schoolDisplayName,
    schoolSnapshot,
  });
  if (!approved) {
    return res.status(409).json({ ok: false, message: 'تعیین محل کارورزی انجام نشد.' });
  }

  // تکمیل نمونهٔ فلو: لیست فاقد محل → فرم تعیین محل → end_manager_assigned_approved
  const flowInstanceId = str(approved.flow_instance_id) || str(flowBootstrap.instanceId);
  if (flowInstanceId) {
    const approvedFd =
      approved.form_data && typeof approved.form_data === 'object'
        ? (approved.form_data as Record<string, unknown>)
        : upsertInput.formData;
    await driveManagerLocationAssignment(req, flowInstanceId, approved, approvedFd);
    const refreshed = (await reloadLocationRow(approved.id)) ?? approved;
    return res.json({ ok: true, data: await locationResponseData(req, refreshed) });
  }

  return res.json({ ok: true, data: await locationResponseData(req, approved) });
}));

router.get('/inside-school-permit-check', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const viewGate = await assertModuleViewAccess(req, 'location_review');
  if (!viewGate.ok) {
    return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
  }
  if (!isSchoolManagerSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به این بررسی است.' });
  }

  const major = str(req.query.major);
  const majorTitle = str(req.query.majorTitle);
  const data = await resolveInsideSchoolPermitEligibility(req, major, majorTitle);
  return res.json({ ok: true, data });
}));

router.post('/:id/decision', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'location_review', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) {
    return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
  }
  if (!isSchoolManagerSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به بررسی محل کارآموزی است.' });
  }

  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const status = str(body.status) as 'approved' | 'returned' | 'rejected';
  const decisionMode = str(body.decisionMode) === 'inside_school_classify'
    ? 'inside_school_classify'
    : 'standard';
  if (!['approved', 'returned', 'rejected'].includes(status)) {
    return res.status(400).json({ ok: false, message: 'وضعیت تصمیم نامعتبر است.' });
  }

  const note = str(body.note || body.managerDecisionNote);
  if ((status === 'returned' || status === 'rejected') && !note) {
    return res.status(400).json({ ok: false, message: 'برای این تصمیم، ثبت توضیح الزامی است.' });
  }

  const schoolPath = activeOrgPath(req);
  const existing = (await listBySchoolOrgPath(schoolPath)).find((r) => String(r.id) === id);
  if (!existing) {
    return res.status(404).json({ ok: false, message: 'درخواست محل کارآموزی یافت نشد یا در حوزه مدرسه شما نیست.' });
  }
  if (!orgPathWithinScope(existing.school_org_path, schoolPath)) {
    return res.status(403).json({ ok: false, message: 'شما مجاز به بررسی این درخواست نیستید.' });
  }
  const guestActor = await assertGuestInternshipActor(schoolPath, str(existing.student_user_id));
  if (!guestActor.ok) {
    return res.status(guestActor.status).json({ ok: false, message: guestActor.message });
  }

  const addToLocationBank =
    status === 'approved' &&
    decisionMode === 'standard' &&
    (body.addToLocationBank === true || body.addToLocationBank === 'true');

  let insideSchoolPermit: { coursePermissionId: string; planTitle?: string } | null = null;
  let schoolDisplayName = str(existing.school);
  let schoolSnapshot = null;
  if (status === 'approved' && decisionMode === 'inside_school_classify') {
    const fd =
      existing.form_data && typeof existing.form_data === 'object'
        ? (existing.form_data as Record<string, unknown>)
        : {};
    const studentMajor = str(fd.major);
    const studentMajorTitle = str(fd.majorTitle);
    const permit = await findInsideSchoolPermitForMajor(req, studentMajor, studentMajorTitle);
    if (permit) {
      insideSchoolPermit = {
        coursePermissionId: permit.coursePermissionId,
        planTitle: permit.planTitle,
      };
    }
    schoolSnapshot = await resolveSchoolWorkplaceSnapshot(req, schoolPath);
    schoolDisplayName = str(schoolSnapshot?.schoolName) || schoolDisplayName;
    if (!schoolSnapshot?.orgAddress) {
      const organNames = await fetchOrganNamesByPathsMap(req, [schoolPath]);
      schoolDisplayName = str(organNames[schoolPath]) || schoolDisplayName;
    }
  }

  const flowInstanceId = str(existing.flow_instance_id);
  const fd =
    existing.form_data && typeof existing.form_data === 'object'
      ? (existing.form_data as Record<string, unknown>)
      : {};

  if (flowInstanceId) {
    if (status === 'rejected') {
      await cancelLocationFlowInstance(req, flowInstanceId);
    } else {
      const flowDecision = resolveManagerLocationFlowDecision(status, decisionMode);
      if (flowDecision) {
        await driveManagerLocationDecision(req, flowInstanceId, id, flowDecision, fd, note);
      }
    }
  }

  const managerUserId = str(req.user?.id);
  const managerName = await resolveManagerDisplayName(managerUserId, {
    managerName: str(body.managerName) || str(req.headers['x-user-name']),
  });

  const saved = await applyManagerDecision({
    id,
    status,
    managerUserId,
    note,
    managerName,
    decisionMode,
    insideSchoolPermit,
    schoolDisplayName,
    schoolSnapshot,
    approvalMetadata:
      status === 'approved' && decisionMode === 'standard'
        ? { addToLocationBank }
        : undefined,
  });
  if (!saved) {
    return res.status(409).json({ ok: false, message: 'این درخواست در وضعیت قابل بررسی نیست.' });
  }

  if (addToLocationBank) {
    try {
      const workplace = await upsertWorkplaceFromApprovedRegistration(req, saved, {
        createdBy: str(req.user?.id),
        schoolOrgPath: schoolPath,
      });
      if (workplace?.id) {
        await markRegistrationAddedToWorkplaceBank(saved.id, workplace.id);
        await linkExperiencesToBankWorkplace(saved.id, workplace.id);
        const refreshed = await findById(saved.id);
        if (refreshed) {
          return res.json({ ok: true, data: await locationResponseData(req, refreshed) });
        }
      }
    } catch (err) {
      console.error('[internship] workplace bank upsert failed:', err);
    }
  }

  return res.json({ ok: true, data: await locationResponseData(req, saved) });
}));

router.get('/:id/events', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }
  const row = await findById(id);
  if (!row) {
    return res.status(404).json({ ok: false, message: 'درخواست یافت نشد.' });
  }
  const gate = await assertLocationWorkflowViewAccess(req, row);
  if (!gate.ok) {
    return res.status(gate.status).json({ ok: false, message: gate.message });
  }
  const timeline = await resolveLocationRegistrationTimeline(row);
  return res.json({ ok: true, data: mapLocationWorkflowPresentation(timeline) });
}));

router.get('/:id/post-completion-actions', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const viewGate = await assertModuleViewAccess(req, 'location_review');
  if (!viewGate.ok) {
    return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
  }
  if (!isSchoolManagerSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به مشاهده این وضعیت است.' });
  }
  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }
  const schoolPath = activeOrgPath(req);
  const row = await findById(id);
  if (!row || !orgPathWithinScope(row.school_org_path, schoolPath)) {
    return res.status(404).json({ ok: false, message: 'درخواست محل کارآموزی یافت نشد یا در حوزه مدرسه شما نیست.' });
  }
  const actions = await buildLocationPostCompletionActions(row);
  return res.json({ ok: true, data: actions });
}));

router.post('/:id/post-approval-revise', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const writeGate = await assertModuleWriteAccess(req, 'location_review', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
  if (!writeGate.ok) {
    return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
  }
  if (!isSchoolManagerSession(req)) {
    return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به ویرایش محل تأییدشده است.' });
  }

  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const decisionMode =
    str(body.decisionMode) === 'inside_school_classify' ? 'inside_school_classify' : 'standard';
  const schoolPath = activeOrgPath(req);
  const existing = await findById(id);
  if (!existing || !orgPathWithinScope(existing.school_org_path, schoolPath)) {
    return res.status(404).json({ ok: false, message: 'درخواست محل کارآموزی یافت نشد یا در حوزه مدرسه شما نیست.' });
  }

  const roster = await listSchoolRosterUsers(req);
  const rosterIds = new Set(
    roster.map((u) => str(u.userId || u.id || u.personId)).filter(Boolean),
  );
  if (!rosterIds.has(str(existing.student_user_id))) {
    return res.status(403).json({
      ok: false,
      message: 'این هنرجو در فهرست دانش‌آموزان مدرسهٔ شما نیست.',
    });
  }
  const guestActor = await assertGuestInternshipActor(schoolPath, str(existing.student_user_id));
  if (!guestActor.ok) {
    return res.status(guestActor.status).json({ ok: false, message: guestActor.message });
  }

  const upsertInput = await payloadToUpsertWithCourseHint(body, req, 'submitted', {
    studentUserId: existing.student_user_id,
    studentName: str(body.studentName) || existing.student_name,
    assignedByManager: true,
  });

  let insideSchoolPermit: { coursePermissionId: string; planTitle?: string } | null = null;
  let schoolDisplayName = str(existing.school);
  let schoolSnapshot = null;
  if (decisionMode === 'inside_school_classify') {
    const fd = upsertInput.formData;
    const studentMajor = str(fd.major) || str(body.major) || str(body.majorCode);
    const studentMajorTitle = str(fd.majorTitle) || str(body.majorTitle);
    const permit = await findInsideSchoolPermitForMajor(req, studentMajor, studentMajorTitle);
    if (permit) {
      insideSchoolPermit = {
        coursePermissionId: permit.coursePermissionId,
        planTitle: permit.planTitle,
      };
    }
    schoolSnapshot = await resolveSchoolWorkplaceSnapshot(req, schoolPath);
    schoolDisplayName = str(schoolSnapshot?.schoolName) || schoolDisplayName;
    if (!schoolSnapshot?.orgAddress) {
      const organNames = await fetchOrganNamesByPathsMap(req, [schoolPath]);
      schoolDisplayName = str(organNames[schoolPath]) || schoolDisplayName;
    }
  }

  const managerUserId = str(req.user?.id);
  const managerName = await resolveManagerDisplayName(managerUserId, {
    managerName: str(body.managerName) || str(req.headers['x-user-name']),
  });

  const addToLocationBank =
    decisionMode === 'standard' &&
    (body.addToLocationBank === true || body.addToLocationBank === 'true');

  const result = await applyManagerPostApprovalLocationRevision({
    registrationId: id,
    actorUserId: managerUserId,
    reason: body.reason ?? body.revisionReason ?? body.note,
    decisionMode,
    nextFormData: upsertInput.formData,
    orgName: upsertInput.orgName,
    orgType: upsertInput.orgType,
    province: upsertInput.province,
    region: upsertInput.region,
    school: upsertInput.school || schoolDisplayName,
    managerName,
    note: str(body.note),
    insideSchoolPermit,
    schoolSnapshot,
    schoolDisplayName,
    addToLocationBank,
    req,
  });

  if (!result.ok) {
    return res.status(result.status).json({
      ok: false,
      message: result.message,
      code: result.code,
      data: result.actions,
    });
  }

  return res.json({
    ok: true,
    message: result.message,
    data: await locationResponseData(req, result.registration),
    postCompletion: result.actions,
  });
}));

router.get('/:id/print-data', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }
  const row = await findById(id);
  if (!row) {
    return res.status(404).json({ ok: false, message: 'درخواست یافت نشد.' });
  }
  if (row.status !== 'approved') {
    return res.status(409).json({ ok: false, message: 'رسید تایید فقط برای محل‌های تاییدشده صادر می‌شود.' });
  }
  const userId = str(req.user?.id);
  const isOwner = row.student_user_id === userId;
  const isManager = isSchoolManagerSession(req);
  if (!isOwner && !isManager && !userCanViewInternshipMonitoring(req)) {
    return res.status(403).json({ ok: false, message: 'دسترسی به رسید تایید مجاز نیست.' });
  }
  const printData = await buildLocationApprovalPrintData(row, { req });
  return res.json({ ok: true, data: printData });
}));

router.get('/:id/introduction-letter-print-data', asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
  const id = str(req.params.id);
  if (!isUuid(id)) {
    return res.status(400).json({ ok: false, message: 'شناسه درخواست نامعتبر است.' });
  }
  const row = await findById(id);
  if (!row) {
    return res.status(404).json({ ok: false, message: 'درخواست یافت نشد.' });
  }
  if (row.status !== 'approved') {
    return res.status(409).json({ ok: false, message: 'معرفینامه فقط پس از تأیید محل کارورزی صادر می‌شود.' });
  }
  const launchDoc = await loadInternshipLaunchPhasesDocument();
  if (!isIntroductionLetterEnabledInDoc(launchDoc)) {
    return res.status(403).json({
      ok: false,
      message: 'صدور معرفینامه در حال حاضر غیرفعال است. از بخش «فازبندی راه‌اندازی» در مدیر اپ قابل فعال‌سازی است.',
    });
  }
  const printData = buildIntroductionLetterPrintData(row);
  if (!printData) {
    return res.status(409).json({
      ok: false,
      message: 'معرفینامه فقط برای محل کارورزی خارج از هنرستان صادر می‌شود.',
    });
  }
  const userId = str(req.user?.id);
  const isOwner = row.student_user_id === userId;
  const isManager = isSchoolManagerSession(req);
  if (!isOwner && !isManager && !userCanViewInternshipMonitoring(req)) {
    return res.status(403).json({ ok: false, message: 'دسترسی به معرفینامه مجاز نیست.' });
  }
  return res.json({ ok: true, data: printData });
}));

export default router;
