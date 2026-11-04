/**
 * اجرای ویرایش محل پس از تأیید توسط مدیر (ذخیره = نهایی).
 * نسخهٔ قبلی در location_registration_events.meta بایگانی می‌شود.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  evaluateLocationPostCompletionActions,
  requireNonEmptyLocationRevisionReason,
  type LocationPostCompletionActionsDto,
} from './locationPostCompletion.js';
import {
  findById,
  type LocationRegistrationRow,
} from './locationRegistrationsRepo.js';
import { appendLocationRegistrationEvent } from './locationRegistrationEventsRepo.js';
import { recordFinalizedInternshipLocation } from './finalizedInternshipLocationSnapshot.js';
import {
  clearInsideSchoolLocationFields,
  clearIntroductionLetterFields,
  clearOutsideSchoolLocationFields,
  clearStaleSupervisorInquiryFields,
  patchIntroductionLetterOnOutsideApproval,
} from './locationIntroductionLetter.js';
import {
  isIntroductionLetterEnabledInDoc,
  loadInternshipLaunchPhasesDocument,
} from './internshipLaunchPhases.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolvePostApprovalLocationRevisionParams,
  type PostApprovalLocationRevisionParams,
} from './internshipRuntimePolicies.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import type { SchoolWorkplaceSnapshot } from './schoolWorkplaceSnapshot.js';
import {
  markRegistrationAddedToWorkplaceBank,
  upsertWorkplaceFromApprovedRegistration,
} from './workplacesRepo.js';
import { linkExperiencesToBankWorkplace } from './workplaceExperiencesRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdOf(row: LocationRegistrationRow): Record<string, unknown> {
  return row.form_data && typeof row.form_data === 'object'
    ? { ...(row.form_data as Record<string, unknown>) }
    : {};
}

function pickScope(fd: Record<string, unknown>): 'inside_school' | 'outside_school' {
  if (str(fd.workplaceLocationScope) === 'inside_school') return 'inside_school';
  if (str(fd.placementMode) === 'inside_school_classify') return 'inside_school';
  return 'outside_school';
}

function buildLocationBeforeAuditSnapshot(row: LocationRegistrationRow): Record<string, unknown> {
  return {
    status: row.status,
    orgName: row.org_name,
    orgType: row.org_type,
    school: row.school,
    province: row.province,
    region: row.region,
    trackingCode: row.tracking_code,
    assignedByManager: row.assigned_by_manager,
    managerDecisionBy: row.manager_decision_by,
    managerDecisionAt: row.manager_decision_at,
    managerDecisionNote: row.manager_decision_note,
    locationScope: pickScope(fdOf(row)),
    formData: fdOf(row),
  };
}

async function loadPostApprovalPolicy(): Promise<PostApprovalLocationRevisionParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolvePostApprovalLocationRevisionParams(
      mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data),
    );
  } catch {
    return resolvePostApprovalLocationRevisionParams({});
  }
}

/** نمره نهایی روی هر کلاس عملیاتی که هنرجو عضو آن است */
export async function studentHasFinalizedGrades(studentUserId: string): Promise<boolean> {
  const r = await query<{ workflow_status: string }>(
    `SELECT COALESCE(cgp.workflow_status, 'not_started') AS workflow_status
     FROM internship.operational_class_students ocs
     INNER JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
     INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
     WHERE ocs.student_user_id = $1
       AND COALESCE(oc.status, '') NOT IN ('archived', 'deleted')`,
    [str(studentUserId)],
  );
  return r.rows.some((row) => isClassGradeFinalLocked(row.workflow_status));
}

export async function buildLocationPostCompletionActions(
  row: LocationRegistrationRow,
): Promise<LocationPostCompletionActionsDto> {
  const [policy, hasGradesFinalized] = await Promise.all([
    loadPostApprovalPolicy(),
    studentHasFinalizedGrades(row.student_user_id),
  ]);
  return evaluateLocationPostCompletionActions({
    status: row.status,
    hasGradesFinalized,
    policy,
  });
}

export type LocationPostApprovalReviseResult =
  | {
      ok: true;
      registration: LocationRegistrationRow;
      actions: LocationPostCompletionActionsDto;
      message: string;
    }
  | {
      ok: false;
      status: number;
      message: string;
      code?: string;
      actions?: LocationPostCompletionActionsDto;
    };

export async function applyManagerPostApprovalLocationRevision(input: {
  registrationId: string;
  actorUserId: string;
  reason: unknown;
  decisionMode: 'standard' | 'inside_school_classify';
  /** form_data نرمال‌شدهٔ جدید (از payload مدیر) */
  nextFormData: Record<string, unknown>;
  orgName: string;
  orgType: string;
  province: string;
  region: string;
  school: string;
  managerName?: string;
  note?: string;
  insideSchoolPermit?: { coursePermissionId: string; planTitle?: string } | null;
  schoolSnapshot?: SchoolWorkplaceSnapshot | null;
  schoolDisplayName?: string;
  addToLocationBank?: boolean;
  req?: AuthenticatedRequest;
}): Promise<LocationPostApprovalReviseResult> {
  const before = await findById(input.registrationId);
  if (!before) {
    return { ok: false, status: 404, message: 'درخواست محل یافت نشد.', code: 'NOT_FOUND' };
  }

  const actions = await buildLocationPostCompletionActions(before);
  const reasonGate = requireNonEmptyLocationRevisionReason(
    input.reason,
    actions.policy.requireReason,
  );
  if (!reasonGate.ok) {
    return { ok: false, status: 400, message: reasonGate.message, code: 'REASON_REQUIRED', actions };
  }
  if (!actions.canRevise.allowed) {
    return {
      ok: false,
      status: 409,
      message: actions.canRevise.message,
      code: actions.canRevise.code,
      actions,
    };
  }

  const prevFd = fdOf(before);
  const prevScope = pickScope(prevFd);
  const nextScope =
    input.decisionMode === 'inside_school_classify' ? 'inside_school' : 'outside_school';
  const beforeAudit = buildLocationBeforeAuditSnapshot(before);

  let nextFd: Record<string, unknown> = {
    ...prevFd,
    ...input.nextFormData,
  };

  clearStaleSupervisorInquiryFields(nextFd);
  clearIntroductionLetterFields(nextFd);

  if (nextScope === 'inside_school') {
    clearOutsideSchoolLocationFields(nextFd);
    const snap = input.schoolSnapshot;
    const schoolLabel =
      str(snap?.schoolName) || str(input.schoolDisplayName) || str(input.school) || str(before.school);
    nextFd.workplaceLocationScope = 'inside_school';
    nextFd.placementMode = 'inside_school_classify';
    nextFd.orgType = 'governmental';
    nextFd.orgName = schoolLabel;
    nextFd.activityField = str(nextFd.activityField) || 'کارگاه هنرستان';
    nextFd.classifiedInsideSchoolAt = new Date().toISOString();
    nextFd.consentNotRequired = true;
    nextFd.consentWaivedReason = 'inside_school_manager_revise';
    if (snap) {
      nextFd.orgAddress = snap.orgAddress;
      nextFd.orgPhone = snap.orgPhone;
      nextFd.orgIdentifier = snap.orgIdentifier;
      nextFd.mapLink = snap.mapLink;
      nextFd.province = snap.province || str(input.province) || before.province;
      nextFd.region = snap.region || str(input.region) || before.region;
      nextFd.school = snap.schoolName || schoolLabel;
      nextFd.mapLat = '';
      nextFd.mapLng = '';
      nextFd.placeId = null;
      if (snap.principalName) nextFd.schoolPrincipalName = snap.principalName;
    }
    if (input.insideSchoolPermit?.coursePermissionId) {
      nextFd.insideSchoolCoursePermissionId = input.insideSchoolPermit.coursePermissionId;
      nextFd.insideSchoolPermitTitle = str(input.insideSchoolPermit.planTitle);
    }
  } else {
    clearInsideSchoolLocationFields(nextFd);
    nextFd.workplaceLocationScope = 'outside_school';
    nextFd.placementMode = 'standard';
    const launchDoc = await loadInternshipLaunchPhasesDocument();
    if (isIntroductionLetterEnabledInDoc(launchDoc)) {
      patchIntroductionLetterOnOutsideApproval(nextFd, before, { forceReissue: true });
    }
  }

  const nowIso = new Date().toISOString();
  nextFd.approvedAt = nowIso;
  nextFd.managerName = str(input.managerName) || str(prevFd.managerName);
  nextFd.postApprovalRevision = {
    at: nowIso,
    by: str(input.actorUserId),
    reason: reasonGate.reason,
    previousScope: prevScope,
    nextScope,
  };

  const note =
    str(input.note) ||
    (nextScope === 'inside_school'
      ? 'ویرایش محل کارورزی (داخل هنرستان) توسط مدیر'
      : 'ویرایش محل کارورزی (خارج هنرستان) توسط مدیر');

  const rowProvince =
    nextScope === 'inside_school' && input.schoolSnapshot?.province
      ? input.schoolSnapshot.province
      : str(input.province) || before.province;
  const rowRegion =
    nextScope === 'inside_school' && input.schoolSnapshot?.region
      ? input.schoolSnapshot.region
      : str(input.region) || before.region;
  const rowSchool =
    nextScope === 'inside_school'
      ? str(input.schoolSnapshot?.schoolName) ||
        str(input.schoolDisplayName) ||
        str(input.school) ||
        before.school
      : str(input.school) || before.school;
  const rowOrgName =
    nextScope === 'inside_school'
      ? str(input.schoolSnapshot?.schoolName) ||
        str(input.schoolDisplayName) ||
        str(input.orgName) ||
        before.org_name
      : str(input.orgName) || str(nextFd.orgName) || before.org_name;
  const rowOrgType =
    nextScope === 'inside_school' ? 'governmental' : str(input.orgType) || str(nextFd.orgType) || before.org_type;

  const upd = await query<LocationRegistrationRow>(
    `UPDATE internship.location_registrations SET
       status = 'approved',
       org_name = $2,
       org_type = $3,
       province = $4,
       region = $5,
       school = $6,
       form_data = $7::jsonb,
       manager_decision_by = $8,
       manager_decision_at = NOW(),
       manager_decision_note = $9,
       assigned_by_manager = true,
       updated_at = NOW()
     WHERE id = $1::uuid
       AND LOWER(BTRIM(status)) IN ('approved', 'finalized')
     RETURNING *`,
    [
      before.id,
      rowOrgName,
      rowOrgType,
      rowProvince,
      rowRegion,
      rowSchool,
      JSON.stringify(nextFd),
      str(input.actorUserId),
      note,
    ],
  );
  const saved = upd.rows[0];
  if (!saved) {
    return {
      ok: false,
      status: 409,
      message: 'ویرایش محل انجام نشد؛ وضعیت فعلی قابل ویرایش نیست.',
      code: 'CONFLICT',
      actions,
    };
  }

  await appendLocationRegistrationEvent({
    registrationId: saved.id,
    action: 'post_approval_revision',
    actorUserId: input.actorUserId,
    actorRole: 'manager',
    fromStatus: before.status,
    toStatus: saved.status,
    comment: reasonGate.reason || note,
    meta: {
      reason: reasonGate.reason,
      previousScope: prevScope,
      nextScope,
      before: beforeAudit,
      after: {
        status: saved.status,
        orgName: saved.org_name,
        orgType: saved.org_type,
        school: saved.school,
        province: saved.province,
        region: saved.region,
        locationScope: nextScope,
        formData: fdOf(saved),
      },
    },
  });

  try {
    await recordFinalizedInternshipLocation(saved.id, 'MANAGER_ASSIGNED');
  } catch (err) {
    console.error('[internship] finalized refresh after location revision:', err);
  }

  if (input.addToLocationBank && nextScope === 'outside_school' && input.req) {
    try {
      const workplace = await upsertWorkplaceFromApprovedRegistration(input.req, saved, {
        createdBy: str(input.actorUserId),
        schoolOrgPath: saved.school_org_path,
      });
      if (workplace?.id) {
        await markRegistrationAddedToWorkplaceBank(saved.id, workplace.id);
        await linkExperiencesToBankWorkplace(saved.id, workplace.id);
      }
    } catch (err) {
      console.error('[internship] workplace bank upsert after location revision:', err);
    }
  }

  const refreshed = (await findById(saved.id)) ?? saved;
  const nextActions = await buildLocationPostCompletionActions(refreshed);

  return {
    ok: true,
    registration: refreshed,
    actions: nextActions,
    message: 'محل کارورزی با موفقیت ویرایش و نهایی شد.',
  };
}
