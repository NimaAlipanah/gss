import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  assertModuleViewAccess,
  assertModuleWriteAccess,
  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
} from '../lib/internshipModuleAccess.js';
import {
  aggregateCourseSurveyAverages,
  answersMapFromResponses,
  buildCourseSurveyResponses,
  buildCourseSurveyStaffAnalytics,
  contentFromResponses,
  extractAnswersMapFromBody,
  getCourseSurveyContentSnapshot,
  sanitizeCourseSurveyAnswers,
} from '../lib/courseSurveyContent.js';
import {
  evaluateCourseSurveySubmitEligibility,
  findApprovedLocationForStudent,
} from '../lib/courseSurveyEligibility.js';
import {
  evaluateCourseSurveyPolicyAvailability,
  loadCourseSurveyPolicy,
} from '../lib/courseSurveyPolicy.js';
import {
  findActiveClassMembershipForStudent,
  listClassIdsForStaffPersonnel,
  loadPermitDateWindow,
} from '../lib/dailyReportEligibility.js';
import {
  findCourseSurveyByStudentPermission,
  findCourseSurveyForStudent,
  insertCourseSurvey,
  isUniqueViolation,
  listCourseSurveysForClassIds,
  listCourseSurveysForOrgPathPrefix,
  listCourseSurveysForSchool,
  loadCoursePermissionTitlesByIds,
  resolveSurveyCenterFilterFields,
  resolveSurveyCoursePermissionTitleFromClass,
  resolveSurveyStudentDisplayName,
  type CourseSurveyListFilter,
  type CourseSurveyRow,
} from '../lib/courseSurveysRepo.js';
import { normalizeOrgPath } from '../lib/orgPath.js';
import { expertOrgPathFromRequest, resolveExpertListOrgPathPrefix } from '../lib/internshipExpertTerritory.js';
import { isInternshipAppManager, isInternshipHqExpert } from '../lib/hqAccess.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import { query } from '../db/index.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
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
  return req.user?.role?.level === 'school' && !isStudentSession(req) && isSchoolLevelStaffSession(req);
}

function isHqSession(req: AuthenticatedRequest): boolean {
  if (isInternshipAppManager(req) || isInternshipHqExpert(req)) return true;
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return (
      lower.includes('roles.hq') ||
      lower.includes('apps.internship.roles.hq') ||
      lower.includes('app-manager')
    );
  });
}

function isRegionExpertSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return lower.includes('region-expert') || lower.includes('region_expert');
  });
}

function isProvinceExpertSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return lower.includes('province-expert') || lower.includes('province_expert');
  });
}

function displayName(req: AuthenticatedRequest): string {
  const u = req.user as { id?: string; name?: string; displayName?: string } | undefined;
  return str(u?.name) || str(u?.displayName) || str(u?.id) || 'کاربر';
}

async function resolveStudentNameForSubmit(
  req: AuthenticatedRequest,
  locationRegistrationId: string,
): Promise<string> {
  const fromSession = displayName(req);
  if (fromSession && fromSession !== str(req.user?.id) && /[\u0600-\u06FF]/.test(fromSession)) {
    return fromSession;
  }
  const r = await query<{ student_name: string; form_data: unknown }>(
    `SELECT student_name, form_data
     FROM internship.location_registrations
     WHERE id = $1::uuid
     LIMIT 1`,
    [str(locationRegistrationId)],
  );
  const row = r.rows[0];
  if (row) {
    const fromLoc = str(row.student_name);
    if (fromLoc && fromLoc !== str(req.user?.id) && /[\u0600-\u06FF\s]/.test(fromLoc)) {
      return fromLoc;
    }
    const fd =
      row.form_data && typeof row.form_data === 'object' && !Array.isArray(row.form_data)
        ? (row.form_data as Record<string, unknown>)
        : {};
    const fromFd = str(fd.studentName || fd.fullName || fd.displayName || fd.name);
    if (fromFd && fromFd !== str(req.user?.id)) return fromFd;
    if (fromLoc) return fromLoc;
  }
  return fromSession;
}

function parseListFilter(req: AuthenticatedRequest): CourseSurveyListFilter {
  return {
    coursePermissionId: str(req.query.coursePermissionId),
    locationRegistrationId: str(req.query.locationRegistrationId),
    operationalClassId: str(req.query.operationalClassId),
    q: str(req.query.q),
  };
}

function rowToDto(
  row: CourseSurveyRow,
  extras?: { studentName?: string; coursePermissionTitle?: string },
) {
  let raw = row.responses;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = [];
    }
  }
  const responses = Array.isArray(raw) ? raw : [];
  const answers = answersMapFromResponses(responses);
  const studentName = str(extras?.studentName) || resolveSurveyStudentDisplayName(row);
  const coursePermissionTitle =
    str(extras?.coursePermissionTitle) ||
    resolveSurveyCoursePermissionTitleFromClass(row) ||
    str(row.course_permission_id);
  const center = resolveSurveyCenterFilterFields(row);
  return {
    id: row.id,
    studentId: row.student_user_id,
    studentName,
    schoolOrgPath: center.schoolOrgPath || row.school_org_path || undefined,
    operationalClassId: row.operational_class_id,
    className: str(row.class_name),
    coursePermissionId: row.course_permission_id,
    coursePermissionTitle,
    permissionItemId: row.permission_item_id,
    locationRegistrationId: row.location_registration_id,
    locationOrgName: str(row.location_org_name),
    orgType: center.orgType || undefined,
    activityField: center.activityField || undefined,
    locationScope: center.locationScope || undefined,
    gender: center.gender || undefined,
    province: center.province || undefined,
    region: center.region || undefined,
    school: center.school || undefined,
    responses,
    /** سازگاری فرانت قدیمی — سؤال‌ها بدون فلگ انتخاب */
    content: contentFromResponses(responses),
    /** سازگاری فرانت قدیمی — map پاسخ‌ها */
    answers,
    questions: answers,
    submittedAt: row.submitted_at,
  };
}

async function resultsPayload(rows: CourseSurveyRow[]) {
  const summary = buildCourseSurveyStaffAnalytics(
    rows.map((r) => ({
      responses: r.responses,
      operational_class_id: r.operational_class_id,
      class_name: r.class_name,
      location_registration_id: r.location_registration_id,
      location_org_name: r.location_org_name,
    })),
  );
  const legacy = aggregateCourseSurveyAverages(rows);
  const titleMap = await loadCoursePermissionTitlesByIds(
    rows.map((r) => r.course_permission_id).filter(Boolean),
  );

  const classOptions = new Map<string, string>();
  const locationOptions = new Map<string, string>();
  const coursePermissionOptions = new Map<string, string>();

  const items = rows.map((r) => {
    const studentName = resolveSurveyStudentDisplayName(r);
    const coursePermissionTitle =
      resolveSurveyCoursePermissionTitleFromClass(r) ||
      titleMap.get(str(r.course_permission_id)) ||
      '';
    const dto = rowToDto(r, {
      studentName,
      coursePermissionTitle: coursePermissionTitle || str(r.course_permission_id),
    });
    if (r.operational_class_id) {
      classOptions.set(r.operational_class_id, str(r.class_name) || 'کلاس بدون نام');
    }
    if (r.location_registration_id) {
      locationOptions.set(
        r.location_registration_id,
        str(r.location_org_name) || 'محل بدون نام',
      );
    }
    if (r.course_permission_id) {
      coursePermissionOptions.set(
        r.course_permission_id,
        coursePermissionTitle || str(r.course_permission_id),
      );
    }
    return dto;
  });

  return {
    items,
    respondentCount: summary.respondentCount,
    overallAvg: summary.overallAvg,
    strongCount: summary.strongCount,
    weakCount: summary.weakCount,
    averages: summary.averages.length ? summary.averages : legacy.averages,
    distributions: summary.distributions,
    byClass: summary.byClass,
    byLocation: summary.byLocation,
    catalog: getCourseSurveyContentSnapshot(),
    filterOptions: {
      classes: [...classOptions.entries()].map(([value, label]) => ({ value, label })),
      locations: [...locationOptions.entries()].map(([value, label]) => ({ value, label })),
      coursePermissions: [...coursePermissionOptions.entries()].map(([value, label]) => ({
        value,
        label,
      })),
    },
  };
}

async function assertStaffSurveyResultsView(req: AuthenticatedRequest) {
  const managerGate = await assertModuleViewAccess(req, 'manager_survey_results');
  if (managerGate.ok) return managerGate;
  const supervisorGate = await assertModuleViewAccess(req, 'supervisor_survey_results');
  if (supervisorGate.ok) return supervisorGate;
  const regionGate = await assertModuleViewAccess(req, 'region_survey_results');
  if (regionGate.ok) return regionGate;
  const provinceGate = await assertModuleViewAccess(req, 'province_survey_results');
  if (provinceGate.ok) return provinceGate;
  const hqGate = await assertModuleViewAccess(req, 'hq_survey_results');
  if (hqGate.ok) return hqGate;
  return managerGate;
}

router.get(
  '/access',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند وضعیت دسترسی نظرسنجی را ببیند.' });
    }
    const studentUserId = str(req.user?.id);
    const policy = await loadCourseSurveyPolicy();
    const policyGate = evaluateCourseSurveyPolicyAvailability(policy);
    const eligibility = await evaluateCourseSurveySubmitEligibility({ studentUserId });
    const membership = eligibility.ok
      ? eligibility.membership
      : eligibility.membership || (await findActiveClassMembershipForStudent(studentUserId));
    const location = eligibility.ok
      ? eligibility.location
      : eligibility.location || (await findApprovedLocationForStudent(studentUserId));
    const window = eligibility.ok
      ? eligibility.window
      : membership
        ? await loadPermitDateWindow(membership.coursePermissionId)
        : null;

    const existing =
      membership != null
        ? await findCourseSurveyByStudentPermission({
            studentUserId,
            coursePermissionId: membership.coursePermissionId,
          })
        : await findCourseSurveyForStudent(studentUserId);

    const businessAllowed = eligibility.ok;
    const allowed = policyGate.ok && businessAllowed && !existing;

    return res.json({
      ok: true,
      data: {
        allowed,
        alreadySubmitted: Boolean(existing),
        reason: existing
          ? 'نظرسنجی این دوره قبلاً ثبت شده است.'
          : !policyGate.ok
            ? policyGate.message
            : businessAllowed
              ? ''
              : eligibility.message,
        membership: membership
          ? {
              operationalClassId: membership.operationalClassId,
              className: membership.className,
              coursePermissionId: membership.coursePermissionId,
              coursePermissionTitle: str(window?.planTitle) || '',
              schoolOrgPath: membership.schoolOrgPath,
            }
          : null,
        location: location
          ? {
              locationRegistrationId: location.locationRegistrationId,
              orgName: location.orgName,
            }
          : null,
        window,
        content: getCourseSurveyContentSnapshot(),
        form: policy.form,
        policy: {
          enabled: policy.enabled,
          availability: policy.availability,
        },
        mine: existing ? rowToDto(existing) : null,
      },
    });
  }),
);

router.get(
  '/mine',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو به نظرسنجی خود دسترسی دارد.' });
    }
    const studentUserId = str(req.user?.id);
    const membership = await findActiveClassMembershipForStudent(studentUserId);
    const row = membership
      ? await findCourseSurveyByStudentPermission({
          studentUserId,
          coursePermissionId: membership.coursePermissionId,
        })
      : await findCourseSurveyForStudent(studentUserId);
    return res.json({
      ok: true,
      data: row
        ? rowToDto(row)
        : {
            responses: [],
            content: getCourseSurveyContentSnapshot(),
            answers: null,
            submitted: false,
          },
    });
  }),
);

router.get(
  '/content',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      const viewGate = await assertStaffSurveyResultsView(req);
      if (!viewGate.ok) {
        return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
      }
    }
    return res.json({
      ok: true,
      data: {
        content: getCourseSurveyContentSnapshot(),
        questions: getCourseSurveyContentSnapshot(),
      },
    });
  }),
);

router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'هنرجو باید از /mine استفاده کند.' });
    }

    const viewGate = await assertStaffSurveyResultsView(req);
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }

    const filter = parseListFilter(req);

    if (isSchoolManagerSession(req)) {
      const school = activeSchoolOrgPath(req);
      if (!school) {
        return res.status(403).json({ ok: false, message: 'مسیر مدرسه مشخص نیست.' });
      }
      const rows = await listCourseSurveysForSchool(normalizeOrgPath(school) || school, filter);
      return res.json({ ok: true, data: await resultsPayload(rows) });
    }

    if (isHqSession(req) || isRegionExpertSession(req) || isProvinceExpertSession(req)) {
      const scoped = resolveExpertListOrgPathPrefix({
        allowNationwide: isHqSession(req),
        scopeRaw: expertOrgPathFromRequest(req),
      });
      if (!scoped.ok) {
        return res.status(scoped.status).json({ ok: false, message: scoped.message });
      }
      const rows = await listCourseSurveysForOrgPathPrefix(scoped.prefix, filter);
      return res.json({ ok: true, data: await resultsPayload(rows) });
    }

    const classIds = await listClassIdsForStaffPersonnel(str(req.user?.id));
    if (classIds.length) {
      const rows = await listCourseSurveysForClassIds(classIds, filter);
      return res.json({ ok: true, data: await resultsPayload(rows) });
    }

    return res.json({ ok: true, data: await resultsPayload([]) });
  }),
);

router.post(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند نظرسنجی ثبت کند.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'student_survey', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    // label/options کلاینت trust نمی‌شود — همیشه از کاتالوگ سرور ساخته می‌شود
    const catalog = getCourseSurveyContentSnapshot();
    const sanitized = sanitizeCourseSurveyAnswers(extractAnswersMapFromBody(body), catalog);
    if (!sanitized.ok) {
      return res.status(400).json({ ok: false, message: sanitized.message });
    }
    const responses = buildCourseSurveyResponses(sanitized.answers, catalog);

    const policy = await loadCourseSurveyPolicy();
    const policyGate = evaluateCourseSurveyPolicyAvailability(policy);
    if (!policyGate.ok) {
      return res.status(409).json({ ok: false, message: policyGate.message, code: policyGate.code });
    }

    const eligibility = await evaluateCourseSurveySubmitEligibility({
      studentUserId: str(req.user?.id),
    });
    if (!eligibility.ok) {
      return res.status(409).json({ ok: false, message: eligibility.message, code: eligibility.code });
    }

    // رفرنس‌ها و ساختار جعلی در body نادیده گرفته می‌شوند
    void body.locationId;
    void body.locationRegistrationId;
    void body.permissionItemId;
    void body.coursePermissionId;
    void body.operationalClassId;
    void body.content;
    void body.responses;
    void body.studentId;
    void body.studentName;

    const existing = await findCourseSurveyByStudentPermission({
      studentUserId: str(req.user?.id),
      coursePermissionId: eligibility.membership.coursePermissionId,
    });
    if (existing) {
      return res.status(409).json({ ok: false, message: 'نظرسنجی این دوره قبلاً ثبت شده است.' });
    }

    try {
      const studentName = await resolveStudentNameForSubmit(
        req,
        eligibility.location.locationRegistrationId,
      );
      const row = await insertCourseSurvey({
        studentUserId: str(req.user?.id),
        studentName,
        schoolOrgPath: eligibility.membership.schoolOrgPath,
        operationalClassId: eligibility.membership.operationalClassId,
        coursePermissionId: eligibility.membership.coursePermissionId,
        permissionItemId: eligibility.permissionItemId,
        locationRegistrationId: eligibility.location.locationRegistrationId,
        responses,
      });
      return res.status(201).json({ ok: true, data: rowToDto(row) });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return res.status(409).json({ ok: false, message: 'نظرسنجی این دوره قبلاً ثبت شده است.' });
      }
      throw err;
    }
  }),
);

export default router;
