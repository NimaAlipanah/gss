import { Router, type IRouter, type Response } from 'express';

import type { AuthenticatedRequest } from '../middleware/auth.js';

import { asyncRoute } from '../middleware/auth.js';

import {

  assertModuleViewAccess,

  assertModuleWriteAccess,

  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,

} from '../lib/internshipModuleAccess.js';

import { activeSchoolOrgPath, isSchoolLevelStaffSession, listEducationalPersonnel } from '../lib/schoolRoster.js';

import {

  findProfileByCourseAndSchool,

  findProfileById,

  rowToApiProfile,

  rowToApiProfileWithLiveHourCap,

  appendCourseStaffAssignmentEvent,

  enrichProfileOrgContext,

  refreshProfileWorkflowEligibility,

} from '../lib/courseStaffAssignmentProfileRepo.js';

import {
  computeCourseHourCapSummary,
  isSchoolAdminStaffScope,
  listClassReadinessForProfile,
  listSchoolAcademicPeriodsForAdminStaff,
  parseSchoolAdminStaffAcademicYear,
  persistHourCapOnProfile,
  schoolAdminStaffCourseKey,
  SCHOOL_ADMIN_STAFF_COURSE_KEY,
} from '../lib/courseStaffHourCap.js';

import {

  enrichAdminStaffLinesForDisplay,

  listAdminStaffLines,

  normalizeAllocatedHours,

  sumAllocatedHours,

  type AdminStaffLineInput,

} from '../lib/courseAdminStaffAssignmentsRepo.js';

import { resolveCoursePermissionContext } from '../lib/classClassificationRepo.js';

import { getBaseEntityInternalClient } from '../lib/baseEntityInternalClient.js';

import { mergePersistedFormData } from '../lib/internshipFormDataNormalize.js';
import { staffHourCapMismatchApiFields } from '../lib/staffHourCapMismatch.js';
import {
  buildStaffPostCompletionActions,
  requestStaffAssignmentPostApprovalRevision,
  staffAssignmentPostCompletionApiFields,
} from '../lib/staffAssignmentPostCompletionService.js';

import { query } from '../db/index.js';

import {

  assertReadyForRegionSubmit,

  assertAllSupervisorsReadyCached,

  assertNoSupervisorAsAdminStaff,

  validateAdminStaffLines,

} from '../lib/staffAssignmentGates.js';

import {
  mergeStaffAssignmentFormDataForPersist,
  persistManagerStaffAssignmentSave,
} from '../lib/staffAssignmentManagerSave.js';
import { applyStaffAssignmentRegionReturn } from '../lib/staffAssignmentRegionFinalize.js';
import {
  SQL_PROFILE_NOT_FINAL_LOCKED_WHERE,
  SQL_PROFILE_QUEUE_FOR_REGION_SET,
} from '../lib/staffAssignmentProfileLock.js';
import { respondWithRouteError } from '../lib/routeErrors.js';

import {

  bootstrapStaffAssignmentFlowWorkspace,

  driveStaffAssignmentDraft,

  driveStaffAssignmentSubmitToRegion,

  driveStaffAssignmentRegionDecision,

  getStaffAssignmentRegionTasks,

} from '../lib/staffAssignmentFlowService.js';

import { resolveCourseStaffTimelineById } from '../lib/courseStaffWorkflowTimeline.js';

import { buildWizardEventMeta } from '../lib/workflowEventSnapshot.js';

import {

  assertExpertTerritoryAllowed,

  expertOrgPathFromRequest,

  expertReviewerScopePath,

  schoolOrgPathInExpertScope,

} from '../lib/internshipExpertTerritory.js';

import {
  parseStaffAssignmentSubjectId,
  STAFF_ASSIGNMENT_FLOW_KEY,
  canManagerEditStaffAssignmentProfile,
  hasStaffAssignmentRegionDecision,
  isStaleReturnDecisionOnRegionQueue,
} from '../lib/staffAssignmentFlowKeys.js';
import { repairStaleReturnDecisionOnRegionQueue } from '../lib/staffAssignmentStaleReturnRepair.js';

import { assertFlowAvailability } from '../lib/internshipReviewGate.js';

import { isInternshipAppManager } from '../lib/hqAccess.js';
import { listAdministrativePersonnelFromHrm } from '../lib/hrmAdministrativePersonnel.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

const NO_SCHOOL_STAFF_FOR_HOUR_ASSIGNMENT_MESSAGE =
  'به‌خاطر نبود نیروی انسانی (پرسنل یا عوامل اداری) امکان تخصیص ساعت وجود ندارد.';

async function schoolHasHumanResourcesForHourAssignment(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<boolean> {
  try {
    const [admin, educational] = await Promise.all([
      listAdministrativePersonnelFromHrm(req, schoolOrgPath),
      listEducationalPersonnel(req),
    ]);
    return admin.length > 0 || educational.length > 0;
  } catch {
    return false;
  }
}



function isRegionExpertSession(req: AuthenticatedRequest): boolean {

  const parts = [

    str(req.headers['x-user-roles']),

    str(req.user?.activeRole),

    str(req.user?.role?.branch),

  ]

    .join(',')

    .toLowerCase();

  return parts.includes('region-expert');

}



async function loadProfileForRequest(req: AuthenticatedRequest, profileId: string) {

  let profile = await findProfileById(profileId);

  if (!profile) return null;



  if (isSchoolLevelStaffSession(req)) {

    const school = activeSchoolOrgPath(req);

    if (school && str(profile.school_org_path) !== school) return null;

    if (isStaleReturnDecisionOnRegionQueue(profile)) {
      profile = await repairStaleReturnDecisionOnRegionQueue(profile);
    }

    profile = await enrichProfileOrgContext(req, profile);

    return profile;

  }



  if (isRegionExpertSession(req) || isInternshipAppManager(req)) {

    const territory = assertExpertTerritoryAllowed(profile.school_org_path, 'region', req);

    if (!territory.ok) return null;

    if (isStaleReturnDecisionOnRegionQueue(profile)) {
      profile = await repairStaleReturnDecisionOnRegionQueue(profile);
    }

    profile = await enrichProfileOrgContext(req, profile);

    return profile;

  }



  return null;

}



function parseAdminLines(body: Record<string, unknown>): AdminStaffLineInput[] {

  const raw = body.adminStaffTable ?? body.adminStaffLines ?? body.lines;

  if (!Array.isArray(raw)) return [];

  return raw.map((item) => {

    const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};

    return {

      personnelId: str(row.personnelId || row.id),

      personnelPosition: str(row.personnelPosition),

      employeeId: str(row.employeeId || row.employee_id),

      allocatedHours: normalizeAllocatedHours(row.allocatedHours),

      selected: row.selected !== false,

    };

  });

}



async function loadRegionKartablProfiles(req: AuthenticatedRequest) {
  const reviewerScope = expertReviewerScopePath('region', expertOrgPathFromRequest(req));
  if (!reviewerScope) return [];

  const tasks = await getStaffAssignmentRegionTasks(req);
  const profileIds = new Set<string>();

  for (const task of tasks) {
    const parsed = parseStaffAssignmentSubjectId(task.subjectId);
    if (!parsed) continue;
    if (!schoolOrgPathInExpertScope(parsed.schoolOrgPath, 'region', reviewerScope)) {
      continue;
    }
    const profile = await findProfileByCourseAndSchool(
      parsed.coursePermissionId,
      parsed.schoolOrgPath,
    );
    if (profile && String(profile.workflow_status || '') !== 'superseded') {
      profileIds.add(profile.id);
    }
  }

  /** ورودی: در انتظار منطقه · خروجی: تصمیم‌گرفته‌شده در محدودهٔ کارشناس */
  const dbRows = await query(
    `SELECT * FROM internship.course_staff_assignment_profiles
     WHERE workflow_status IS DISTINCT FROM 'superseded'
       AND course_permission_id LIKE '__school_admin_staff__:%'
       AND (
         workflow_status = 'submitted_to_region'
         OR workflow_status IN (
           'region_approved',
           'region_returned',
           'region_rejected',
           'submitted_to_hrm',
           'hrm_approved_locked',
           'hrm_rejected'
         )
         OR NULLIF(BTRIM(COALESCE(region_decision, '')), '') IS NOT NULL
       )
     ORDER BY updated_at DESC
     LIMIT 300`,
  );

  for (const row of dbRows.rows) {
    const profile = row as { id: string; school_org_path: string };
    if (schoolOrgPathInExpertScope(profile.school_org_path, 'region', reviewerScope)) {
      profileIds.add(profile.id);
    }
  }

  const out = [];
  for (const id of profileIds) {
    let profile = await findProfileById(id);
    if (!profile) continue;
    if (isStaleReturnDecisionOnRegionQueue(profile)) {
      profile = await repairStaleReturnDecisionOnRegionQueue(profile);
    }
    const enriched = await enrichProfileOrgContext(req, profile);
    const adminLines = await listAdminStaffLines(
      profile.course_permission_id,
      profile.school_org_path,
    );
    const adminStaffLines = await enrichAdminStaffLinesForDisplay(adminLines);
    out.push({
      ...rowToApiProfile(enriched),
      adminStaffLines,
    });
  }
  return out.sort((a, b) => {
    const aAt = String((a as { updatedAt?: unknown }).updatedAt ?? '');
    const bAt = String((b as { updatedAt?: unknown }).updatedAt ?? '');
    return new Date(bAt).getTime() - new Date(aAt).getTime();
  });
}



router.get(

  '/',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const scope = str(req.query.scope) || 'mine';



    if (scope === 'kartabl') {

      const viewGate = await assertModuleViewAccess(req, 'timing_kartabl');

      if (!viewGate.ok) {

        return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

      }

      if (!isRegionExpertSession(req) && !isInternshipAppManager(req)) {

        return res.status(403).json({ ok: false, message: 'کارتابل تخصیص نیرو فقط برای کارشناس منطقه است.' });

      }

      const data = await loadRegionKartablProfiles(req);

      return res.json({ ok: true, data });

    }



    const viewGate = await assertModuleViewAccess(req, 'hr_management');

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    if (!isSchoolLevelStaffSession(req)) {

      return res.status(403).json({ ok: false, message: 'فقط کاربران سطح مدرسه دسترسی دارند.' });

    }

    const schoolOrgPath = activeSchoolOrgPath(req);

    const coursePermissionIdRaw = str(req.query.coursePermissionId);
    const academicYearQ = str(req.query.academicYear);

    if (coursePermissionIdRaw || academicYearQ) {
      let coursePermissionId = coursePermissionIdRaw;
      let ay = academicYearQ || parseSchoolAdminStaffAcademicYear(coursePermissionId) || '';
      if (coursePermissionId && !isSchoolAdminStaffScope(coursePermissionId)) {
        const courseCtx = await resolveCoursePermissionContext(req, coursePermissionId);
        ay = ay || str(courseCtx?.academicYear);
      }
      if (!ay) {
        return res.status(400).json({
          ok: false,
          message: 'برای تخصیص عوامل اداری، انتخاب دوره تحصیلی الزامی است.',
        });
      }
      try {
        coursePermissionId = schoolAdminStaffCourseKey(ay);
      } catch (err) {
        return res.status(400).json({
          ok: false,
          message: err instanceof Error ? err.message : 'دوره تحصیلی نامعتبر است.',
        });
      }

      const profile = await refreshProfileWorkflowEligibility(
        coursePermissionId,
        schoolOrgPath,
        req,
        ay,
      );
      if (profile) {
        const { retireLegacyAdminStaffProfilesForSchool } = await import(
          '../lib/adminStaffProfileConsolidation.js'
        );
        await retireLegacyAdminStaffProfilesForSchool({
          schoolOrgPath: schoolOrgPath || profile.school_org_path,
          keepProfileId: profile.id,
          keepCoursePermissionId: profile.course_permission_id,
          actorUserId: req.user?.id || null,
        });
      }

      return res.json({ ok: true, data: profile ? [rowToApiProfile(profile)] : [] });

    }

    const r = await query(

      `SELECT * FROM internship.course_staff_assignment_profiles
       WHERE school_org_path = $1
         AND course_permission_id LIKE '__school_admin_staff__:%'
         AND workflow_status IS DISTINCT FROM 'superseded'
       ORDER BY updated_at DESC`,

      [schoolOrgPath],

    );

    return res.json({ ok: true, data: r.rows.map((row) => rowToApiProfile(row as never)) });

  }),

);

/**
 * دوره‌های تحصیلی قابل انتخاب برای تخصیص عوامل اداری مدرسه.
 * باید قبل از /:profileId ثبت شود.
 */
router.get(
  '/academic-periods',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    if (!isSchoolLevelStaffSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط کاربران سطح مدرسه دسترسی دارند.' });
    }
    const schoolOrgPath = activeSchoolOrgPath(req);
    if (!schoolOrgPath) {
      return res.status(400).json({ ok: false, message: 'مدرسه الزامی است.' });
    }
    const schoolNameHint = str(req.query.schoolName);
    const periods = await listSchoolAcademicPeriodsForAdminStaff(schoolOrgPath, schoolNameHint);
    return res.json({ ok: true, data: periods });
  }),
);

router.post(
  '/ensure',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(
      req,
      'hr_management',
      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
    );
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const scope = str(body.scope).toLowerCase();
    let academicYear = str(body.academicYear);
    let coursePermissionId = str(body.coursePermissionId);

    /** F07 فقط آموزشگاه+سال — کلید دوره‌محور قدیمی دیگر ساخته نمی‌شود */
    const looksLikeSchoolKey =
      scope === 'school' ||
      !coursePermissionId ||
      coursePermissionId === SCHOOL_ADMIN_STAFF_COURSE_KEY ||
      isSchoolAdminStaffScope(coursePermissionId);

    if (!looksLikeSchoolKey) {
      const courseCtx = await resolveCoursePermissionContext(req, coursePermissionId);
      academicYear = academicYear || str(courseCtx?.academicYear);
      if (!academicYear) {
        return res.status(400).json({
          ok: false,
          message:
            'تخصیص عوامل اداری فقط در سطح آموزشگاه و سال تحصیلی است. دوره تحصیلی را مشخص کنید.',
        });
      }
      coursePermissionId = '';
    }

    const ayFromKey = parseSchoolAdminStaffAcademicYear(coursePermissionId) || '';
    const ay = academicYear || ayFromKey;
    if (!ay) {
      return res.status(400).json({
        ok: false,
        message: 'برای تخصیص عوامل اداری، انتخاب دوره تحصیلی الزامی است.',
      });
    }
    try {
      coursePermissionId = schoolAdminStaffCourseKey(ay);
    } catch (err) {
      return res.status(400).json({
        ok: false,
        message: err instanceof Error ? err.message : 'دوره تحصیلی نامعتبر است.',
      });
    }

    const schoolOrgPath = activeSchoolOrgPath(req);
    if (!schoolOrgPath) {
      return res.status(400).json({ ok: false, message: 'مدرسه الزامی است.' });
    }

    const hasHumanResources = await schoolHasHumanResourcesForHourAssignment(req, schoolOrgPath);
    if (!hasHumanResources) {
      return res.status(409).json({
        ok: false,
        message: NO_SCHOOL_STAFF_FOR_HOUR_ASSIGNMENT_MESSAGE,
      });
    }

    let profile = await refreshProfileWorkflowEligibility(
      coursePermissionId,
      schoolOrgPath,
      req,
      ay,
    );
    if (!profile) {
      return res.status(409).json({ ok: false, message: 'ایجاد پروفایل تخصیص نیرو ناموفق بود.' });
    }
    profile = await enrichProfileOrgContext(req, profile);

    const { retireLegacyAdminStaffProfilesForSchool } = await import(
      '../lib/adminStaffProfileConsolidation.js'
    );
    await retireLegacyAdminStaffProfilesForSchool({
      schoolOrgPath,
      keepProfileId: profile.id,
      keepCoursePermissionId: profile.course_permission_id,
      actorUserId: req.user?.id || null,
    });

    const avail = await assertFlowAvailability(STAFF_ASSIGNMENT_FLOW_KEY);
    if (avail.ok) {
      try {
        const boot = await bootstrapStaffAssignmentFlowWorkspace(req, profile, profile.form_data);
        if (boot.instanceId) {
          profile = (await findProfileById(profile.id)) ?? profile;
        }
      } catch (err) {
        return respondWithRouteError(req, res, err, {
          route: 'start-staff-assignment-flow',
          profileId: profile.id,
        });
      }
    }

    const extras = await staffAssignmentPostCompletionApiFields(profile);
    return res.json({ ok: true, data: { ...rowToApiProfile(profile), ...extras } });
  }),
);



router.get(

  '/:profileId/summary',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const viewGate = await assertModuleViewAccess(req, 'hr_management');

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const course = !isSchoolAdminStaffScope(profile.course_permission_id)
      ? await resolveCoursePermissionContext(req, profile.course_permission_id)
      : null;

    const summary = await computeCourseHourCapSummary(

      profile.course_permission_id,

      profile.school_org_path,

      course,

    );

    const mismatch = staffHourCapMismatchApiFields({
      hasAssignment:
        (Number(summary.hourCapAllocated) || 0) > 0 ||
        !['', 'not_started', 'eligible'].includes(String(profile.workflow_status || '').trim()),
      allocatedHours: summary.hourCapAllocated,
      storedHourCapTotal: Number(profile.hour_cap_total) || 0,
      liveHourCapTotal: summary.hourCapTotal,
      formData: profile.form_data,
    });

    if (!mismatch.hourCapNeedsReview) {
      await persistHourCapOnProfile(profile.id, summary);
    }

    return res.json({ ok: true, data: { profileId, ...summary, ...mismatch } });

  }),

);



router.get(

  '/:profileId/class-readiness',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const viewGate = await assertModuleViewAccess(req, 'hr_management');

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const readiness = await listClassReadinessForProfile(

      profile.course_permission_id,

      profile.school_org_path,

      new Map(),

    );

    const supervisorIds = readiness.map((r) => str(r.supervisorId)).filter(Boolean);

    const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(supervisorIds);

    const data = readiness.map((row) => ({

      ...row,

      supervisorName: row.supervisorId

        ? str(briefs.get(str(row.supervisorId))?.displayName) || row.supervisorName

        : row.supervisorName,

    }));

    return res.json({ ok: true, data });

  }),

);



router.get(

  '/:profileId/timeline',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const moduleId =
      isRegionExpertSession(req) && !isSchoolLevelStaffSession(req)
        ? 'timing_kartabl'
        : 'hr_management';

    const viewGate = await assertModuleViewAccess(req, moduleId);

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const timeline = await resolveCourseStaffTimelineById(profileId, req);

    return res.json({ ok: true, data: timeline });

  }),

);



router.get(

  '/:profileId',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const moduleId =

      isRegionExpertSession(req) && !isSchoolLevelStaffSession(req)

        ? 'timing_kartabl'

        : 'hr_management';

    const viewGate = await assertModuleViewAccess(req, moduleId);

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const adminLines = await listAdminStaffLines(profile.course_permission_id, profile.school_org_path);
    const enrichedAdminLines = await enrichAdminStaffLinesForDisplay(adminLines);
    const api = await rowToApiProfileWithLiveHourCap(profile);
    const extras = await staffAssignmentPostCompletionApiFields(profile);

    return res.json({
      ok: true,
      data: {
        ...api,
        adminStaffLines: enrichedAdminLines,
        ...extras,
      },
    });

  }),

);



router.get(

  '/:profileId/post-completion-actions',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const viewGate = await assertModuleViewAccess(req, 'hr_management');

    if (!viewGate.ok) {

      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    }

    if (!isSchoolLevelStaffSession(req)) {

      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه به این عملیات دسترسی دارد.' });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const actions = await buildStaffPostCompletionActions(profile);

    return res.json({ ok: true, data: actions });

  }),

);



router.post(

  '/:profileId/request-revision',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const writeGate = await assertModuleWriteAccess(

      req,

      'hr_management',

      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,

    );

    if (!writeGate.ok) {

      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    }

    if (!isSchoolLevelStaffSession(req)) {

      return res.status(403).json({ ok: false, message: 'فقط مدیر مدرسه مجاز به درخواست ویرایش است.' });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    const result = await requestStaffAssignmentPostApprovalRevision({

      profileId,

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

    const refreshed = await findProfileById(profileId);

    const adminLines = refreshed

      ? await enrichAdminStaffLinesForDisplay(

          await listAdminStaffLines(refreshed.course_permission_id, refreshed.school_org_path),

        )

      : [];

    return res.json({

      ok: true,

      data: {

        message: result.message,

        previousSnapshotVersion: result.previousSnapshotVersion,

        preservedSnapshotVersion: result.preservedSnapshotVersion,

        actions: result.actions,

        ...(refreshed

          ? {

              ...rowToApiProfile(refreshed),

              adminStaffLines: adminLines,

              postCompletion: result.actions,

              canRequestStaffRevision: false,

              latestSnapshotVersion: result.actions.latestSnapshotVersion,

              approvedAssignmentStale: result.actions.approvedAssignmentStale,

            }

          : {}),

      },

    });

  }),

);



router.post(

  '/:profileId/save',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const writeGate = await assertModuleWriteAccess(

      req,

      'hr_management',

      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,

    );

    if (!writeGate.ok) {

      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    if (!canManagerEditStaffAssignmentProfile(profile)) {
      return res.status(409).json({
        ok: false,
        message: hasStaffAssignmentRegionDecision(profile)
          ? 'پس از تصمیم کارشناس منطقه، فرم قابل ویرایش نیست.'
          : 'پس از تأیید نهایی منطقه/HRM، فرم قابل ویرایش نیست.',
      });
    }

    const editingWhilePendingRegion =
      profile.workflow_status === 'submitted_to_region' &&
      !hasStaffAssignmentRegionDecision(profile);



    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const saveMode = body.saveMode === 'draft' ? 'draft' : 'complete';

    const wizardStep = Math.max(0, Math.min(2, Number(body.wizardStep) || 0));

    const lines = parseAdminLines(body);



    try {

      if (lines.length) {
        await assertNoSupervisorAsAdminStaff(
          req,
          lines.filter((l) => l.selected !== false).map((l) => str(l.personnelId)),
        );
      }

      let updated = await persistManagerStaffAssignmentSave({
        profile,
        req,
        body,
        lines,
        mergePersistedFormData,
        editingWhilePendingRegion,
      });

      const mergedForm = mergeStaffAssignmentFormDataForPersist(
        profile.form_data,
        body,
        mergePersistedFormData,
      );

      const avail = await assertFlowAvailability(STAFF_ASSIGNMENT_FLOW_KEY);

      let flowDrove = false;

      if (avail.ok && !editingWhilePendingRegion) {

        const refreshed = await findProfileById(profile.id);

        if (refreshed) {

          await driveStaffAssignmentDraft(req, refreshed, mergedForm, wizardStep);

          updated = (await findProfileById(profile.id)) as never;

          flowDrove = true;

        }

      } else if (saveMode === 'draft' && !editingWhilePendingRegion) {

        const statusR = await query(

          `UPDATE internship.course_staff_assignment_profiles SET

             workflow_status = CASE

               WHEN workflow_status = 'not_started' THEN 'eligible'

               ELSE 'admin_draft'

             END,

             flow_business_state = 'admin_draft',

             updated_at = NOW()

           WHERE id = $1

           RETURNING *`,

          [profile.id],

        );

        updated = statusR.rows[0] as never;

      }



      if (!flowDrove) {

        await appendCourseStaffAssignmentEvent({

          profileId: profile.id,

          action: editingWhilePendingRegion
            ? 'admin_updated_while_pending'
            : saveMode === 'draft'
              ? 'admin_draft_saved'
              : 'admin_updated',

          actorUserId: str(req.user?.id),

          actorRole: 'manager',

          fromStatus: profile.workflow_status,

          toStatus: str((updated as { workflow_status?: string })?.workflow_status),

          meta: buildWizardEventMeta({

            wizardStep,

            formData: mergedForm,

            saveMode: editingWhilePendingRegion ? 'pending_region_edit' : saveMode,

            flowInstanceId: str(profile.flow_instance_id) || null,

          }),

        });

      }

      return res.json({ ok: true, data: rowToApiProfile(updated) });

    } catch (e) {
      return respondWithRouteError(req, res, e, { route: 'save', profileId });
    }

  }),

);



router.post(

  ['/:profileId/submit-region', '/:profileId/submit-to-region'],

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const writeGate = await assertModuleWriteAccess(

      req,

      'hr_management',

      MODULE_ACCESS_READ_ONLY_MESSAGE_FA,

    );

    if (!writeGate.ok) {

      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    }

    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    // task.send نود notify_region_assigned دوباره همین endpoint را صدا می‌زند —
    // اگر دامنه از قبل در صف منطقه است، 200 idempotent برگردان تا فلو جلو برود.
    if (
      profile.workflow_status === 'submitted_to_region' ||
      profile.workflow_status === 'region_approved' ||
      profile.workflow_status === 'submitted_to_hrm' ||
      profile.workflow_status === 'hrm_approved_locked'
    ) {
      return res.json({ ok: true, idempotent: true, data: rowToApiProfile(profile) });
    }

    const allowedSubmitStatuses = new Set([
      'not_started',
      'eligible',
      'admin_draft',
      'region_returned',
      'hrm_rejected',
    ]);
    if (!allowedSubmitStatuses.has(profile.workflow_status)) {
      return res.status(409).json({
        ok: false,
        message: 'در این وضعیت امکان ارسال به منطقه وجود ندارد.',
      });
    }



    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const mergedForm = mergeStaffAssignmentFormDataForPersist(
      profile.form_data,
      body,
      mergePersistedFormData,
    );

    const lines = parseAdminLines(body);

    let allocated = 0;

    try {
      if (lines.length) {
        const savedLines = await validateAdminStaffLines(
          req,
          profile.course_permission_id,
          profile.school_org_path,
          lines,
          { requireAtLeastOne: true, profileId: profile.id },
        );
        await assertAllSupervisorsReadyCached(
          req,
          profile.course_permission_id,
          profile.school_org_path,
        );
        allocated = sumAllocatedHours(savedLines);
      }

      if (!lines.length) {

        const ready = await assertReadyForRegionSubmit(

          req,

          profile.course_permission_id,

          profile.school_org_path,

        );

        allocated = ready.allocated;

      }



      const avail = await assertFlowAvailability(STAFF_ASSIGNMENT_FLOW_KEY);

      let flowDrove = false;

      let updated = profile;

      let reachedRegionReview = false;

      if (avail.ok) {

        const driven = await driveStaffAssignmentSubmitToRegion(req, profile, mergedForm);

        updated = (await findProfileById(profile.id)) ?? profile;

        flowDrove = true;

        const node = str(driven?.instance?.currentNode || updated.current_node);

        reachedRegionReview = node === 'region_review' || node === 'step_region_review';

        if (!reachedRegionReview) {

          return res.status(409).json({

            ok: false,

            message: `گردش‌کار به مرحله بررسی منطقه نرسید (نود فعلی: ${node || 'نامشخص'}).`,

            data: rowToApiProfile(updated),

          });

        }

      }



      const r = await query(

        `UPDATE internship.course_staff_assignment_profiles SET

           ${SQL_PROFILE_QUEUE_FOR_REGION_SET},

           hour_cap_allocated = $2,

           form_data = $3::jsonb,

           updated_at = NOW()

         WHERE id = $1

           AND ${SQL_PROFILE_NOT_FINAL_LOCKED_WHERE}

         RETURNING *`,

        [profile.id, allocated, JSON.stringify(mergedForm)],

      );

      updated = (r.rows[0] as never) ?? ((await findProfileById(profile.id)) as never) ?? updated;



      if (!flowDrove) {

        await appendCourseStaffAssignmentEvent({

          profileId: profile.id,

          action: 'submitted_to_region',

          actorUserId: str(req.user?.id),

          actorRole: 'manager',

          fromStatus: profile.workflow_status,

          toStatus: 'submitted_to_region',

          meta: buildWizardEventMeta({

            wizardStep: 2,

            formData: mergedForm,

            saveMode: 'submit',

            flowInstanceId: str(profile.flow_instance_id) || null,

          }),

        });

      }

      return res.json({ ok: true, data: rowToApiProfile(updated) });

    } catch (e) {
      return respondWithRouteError(req, res, e, { route: 'submit-region', profileId });
    }

  }),

);



router.post(

  '/:profileId/region-decision',

  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {

    const profileId = str(req.params.profileId);

    if (!isUuid(profileId)) {

      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });

    }

    const writeGate = await assertModuleWriteAccess(

      req,

      'timing_kartabl',

      'دسترسی شما به کارتابل فقط مشاهده است و امکان تأیید یا رد وجود ندارد.',

    );

    if (!writeGate.ok) {

      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });

    }

    if (!isRegionExpertSession(req) && !isInternshipAppManager(req)) {

      return res.status(403).json({ ok: false, message: 'تصمیم منطقه فقط توسط کارشناس منطقه مجاز است.' });

    }



    const profile = await loadProfileForRequest(req, profileId);

    if (!profile) {

      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });

    }

    if (profile.workflow_status !== 'submitted_to_region') {

      return res.status(409).json({ ok: false, message: 'پرونده در وضعیت بررسی منطقه نیست.' });

    }



    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const rawDecision = str(body.decision).toUpperCase();

    const decision =
      rawDecision === 'REGION_APPROVE' || rawDecision === 'APPROVE'
        ? 'APPROVE'
        : rawDecision === 'RETURN' ||
            rawDecision === 'REGION_REJECT' ||
            rawDecision === 'REJECT'
          ? 'RETURN'
          : '';

    if (!decision) {
      return res.status(400).json({
        ok: false,
        message: 'تصمیم نامعتبر است (APPROVE / RETURN).',
      });
    }

    const comment = str(body.comment || body.regionComment);
    if (decision === 'RETURN' && !comment) {
      return res.status(400).json({
        ok: false,
        message: 'ذکر دلیل بازگشت جهت اصلاح الزامی است.',
      });
    }



    try {

      const avail = await assertFlowAvailability(STAFF_ASSIGNMENT_FLOW_KEY);

      const flowDrove = avail.ok && !!str(profile.flow_instance_id);

      if (flowDrove) {

        await driveStaffAssignmentRegionDecision(req, profile, decision, profile.form_data, {

          comment,

          reviewerUserId: str(req.user?.id),

        });

      } else if (decision === 'APPROVE') {
        const { finalizeStaffAssignmentRegionApproval } = await import(
          '../lib/staffAssignmentRegionFinalize.js'
        );
        await finalizeStaffAssignmentRegionApproval({
          profile,
          reviewerUserId: str(req.user?.id),
          regionComment: comment,
        });
      } else {
        await applyStaffAssignmentRegionReturn({
          profileId: profile.id,
          reviewerUserId: str(req.user?.id),
          regionComment: comment,
          fromStatus: profile.workflow_status,
        });
      }



      const updated = await findProfileById(profile.id);

      return res.json({ ok: true, data: updated ? rowToApiProfile(updated) : null });

    } catch (e) {
      return respondWithRouteError(req, res, e, { route: 'region-decision', profileId, decision });
    }

  }),

);



/** Alias سازگار با نام قدیمی — همان region-decision با decision=RETURN */
router.post(
  '/:profileId/return-to-school',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    req.body = {
      ...(req.body && typeof req.body === 'object' ? (req.body as object) : {}),
      decision: 'RETURN',
      comment: str((req.body as Record<string, unknown>)?.comment || (req.body as Record<string, unknown>)?.regionComment),
    };
    const profileId = str(req.params.profileId);
    if (!isUuid(profileId)) {
      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });
    }
    const writeGate = await assertModuleWriteAccess(
      req,
      'timing_kartabl',
      'دسترسی شما به کارتابل فقط مشاهده است و امکان تأیید یا رد وجود ندارد.',
    );
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }
    if (!isRegionExpertSession(req) && !isInternshipAppManager(req)) {
      return res.status(403).json({ ok: false, message: 'تصمیم منطقه فقط توسط کارشناس منطقه مجاز است.' });
    }
    const profile = await loadProfileForRequest(req, profileId);
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });
    }
    if (profile.workflow_status !== 'submitted_to_region') {
      return res.status(409).json({ ok: false, message: 'پرونده در وضعیت بررسی منطقه نیست.' });
    }
    const comment = str((req.body as Record<string, unknown>).comment);
    if (!comment) {
      return res.status(400).json({ ok: false, message: 'ذکر دلیل بازگشت جهت اصلاح الزامی است.' });
    }
    try {
      const avail = await assertFlowAvailability(STAFF_ASSIGNMENT_FLOW_KEY);
      const flowDrove = avail.ok && !!str(profile.flow_instance_id);
      if (flowDrove) {
        await driveStaffAssignmentRegionDecision(req, profile, 'RETURN', profile.form_data, {
          comment,
          reviewerUserId: str(req.user?.id),
        });
      } else {
        await applyStaffAssignmentRegionReturn({
          profileId: profile.id,
          reviewerUserId: str(req.user?.id),
          regionComment: comment,
          fromStatus: profile.workflow_status,
        });
      }
      const updated = await findProfileById(profile.id);
      return res.json({ ok: true, data: updated ? rowToApiProfile(updated) : null });
    } catch (e) {
      return respondWithRouteError(req, res, e, { route: 'return-to-school', profileId });
    }
  }),
);

/**
 * مسیر قدیمی ارسال HRM — دیگر استفاده نمی‌شود؛ تأیید منطقه همان ثبت نهایی است.
 */
router.post(
  '/:profileId/submit-to-hrm',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isInternshipAppManager(req)) {
      return res.status(403).json({ ok: false, message: 'فقط مدیر سامانه مجاز است.' });
    }
    const profileId = str(req.params.profileId);
    if (!isUuid(profileId)) {
      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است.' });
    }
    const profile = await findProfileById(profileId);
    if (!profile) return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد.' });
    const { finalizeStaffAssignmentRegionApproval } = await import(
      '../lib/staffAssignmentRegionFinalize.js'
    );
    const result = await finalizeStaffAssignmentRegionApproval({
      profile,
      reviewerUserId: str(req.user?.id) || 'system',
      regionComment: str((req.body as Record<string, unknown>)?.comment),
    });
    return res.json({
      ok: true,
      data: {
        workflowStatus: result.workflowStatus,
        linesCount: result.linesCount,
        allocatedHours: result.allocatedHours,
        hrmSkipped: true,
      },
    });
  }),
);

export default router;



