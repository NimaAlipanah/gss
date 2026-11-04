/**
 * پس از تأیید کارشناس منطقه: قفل و ماندگاری قطعی تخصیص اداری در DB.
 * ارسال به HRM نداریم — ردیف‌های course_admin_staff_assignments + snapshot پروفایل منبع حقیقت‌اند.
 *
 * قبل از APPROVE: سقف ساعت و آمادگی مربی از کلاس‌های زنده (غیر deleted) دوباره validate می‌شود.
 */
import type { PoolClient } from 'pg';
import {
  listAdminStaffLines,
  sumAllocatedHours,
} from './courseAdminStaffAssignmentsRepo.js';
import {
  appendCourseStaffAssignmentEvent,
  type CourseStaffAssignmentProfileRow,
  findProfileById,
} from './courseStaffAssignmentProfileRepo.js';
import { assertAdminStaffLinesReadyForRegionFinalize } from './staffAssignmentGates.js';
import { listActiveManagerGrantPersonnelIds } from './managerGrantMembershipsRepo.js';
import {
  buildStaffApprovedSnapshotPayload,
  insertStaffApprovedSnapshot,
} from './staffAssignmentApprovedSnapshots.js';
import { isStaffPostApprovalRevisionActive } from './staffAssignmentPostCompletion.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  resolveMainUnitLocalId,
  resolveSchoolLocalIdsByPathsInternal,
} from './schoolLocalIdSnapshot.js';
import {
  hasStaffAssignmentRegionDecision,
  isStaffAssignmentFinalLockedStatus,
  STAFF_ASSIGNMENT_APPROVED_STATUS,
} from './staffAssignmentFlowKeys.js';
import {
  runWithLockedStaffAssignmentProfile,
  SQL_PROFILE_PENDING_REGION_WHERE,
  StaffAssignmentProfileConflictError,
} from './staffAssignmentProfileLock.js';

export {
  isStaffAssignmentFinalLockedStatus,
  STAFF_ASSIGNMENT_APPROVED_STATUS,
} from './staffAssignmentFlowKeys.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type RegionApprovalFinalizeResult = {
  workflowStatus: typeof STAFF_ASSIGNMENT_APPROVED_STATUS;
  linesCount: number;
  allocatedHours: number;
  profile: CourseStaffAssignmentProfileRow;
};

type RegionApprovalFinalizeLockedResult = RegionApprovalFinalizeResult & {
  event: Parameters<typeof appendCourseStaffAssignmentEvent>[0];
};

async function finalizeStaffAssignmentRegionApprovalLocked(
  client: PoolClient,
  profile: CourseStaffAssignmentProfileRow,
  reviewerUserId: string,
  regionComment: string,
): Promise<RegionApprovalFinalizeLockedResult> {
  if (isStaffAssignmentFinalLockedStatus(profile.workflow_status) && profile.region_status === 'approved') {
    const lines = await listAdminStaffLines(profile.course_permission_id, profile.school_org_path, client);
    return {
      workflowStatus: STAFF_ASSIGNMENT_APPROVED_STATUS,
      linesCount: lines.length,
      allocatedHours: sumAllocatedHours(lines),
      profile,
      event: {
        profileId: profile.id,
        action: 'region_approved',
        actorUserId: reviewerUserId,
        actorRole: 'region',
        fromStatus: profile.workflow_status,
        toStatus: STAFF_ASSIGNMENT_APPROVED_STATUS,
        comment: regionComment,
        meta: { idempotent: true },
      },
    };
  }

  if (profile.workflow_status !== 'submitted_to_region' || hasStaffAssignmentRegionDecision(profile)) {
    throw new StaffAssignmentProfileConflictError(
      'پرونده دیگر در صف بررسی منطقه نیست یا مدیر هم‌زمان ویرایش کرده است.',
    );
  }

  const prefetchedLines = await listAdminStaffLines(
    profile.course_permission_id,
    profile.school_org_path,
    client,
  );
  const { adminLines: lines, allocated: allocatedHours, summary } =
    await assertAdminStaffLinesReadyForRegionFinalize(
      profile.course_permission_id,
      profile.school_org_path,
      { lines: prefetchedLines },
    );

  const approvedAt = new Date().toISOString();
  const academicYear = str(profile.academic_year) || summary.academicYear;
  const nonHrmPersonnelIds = await listActiveManagerGrantPersonnelIds({
    personnelIds: lines.map((line) => str(line.personnel_id)),
    hostSchoolOrgPath: str(profile.school_org_path),
    academicYear,
  });
  let schoolLocalId = str(profile.school_local_id);
  let mainUnitLocalId = str(profile.main_unit_local_id);
  if (!schoolLocalId) {
    const map = await resolveSchoolLocalIdsByPathsInternal([profile.school_org_path]);
    schoolLocalId = str(map.get(normalizeOrgPath(profile.school_org_path)));
  }
  if (schoolLocalId && !mainUnitLocalId) {
    mainUnitLocalId = await resolveMainUnitLocalId(schoolLocalId);
  }
  const snapshotPayload = buildStaffApprovedSnapshotPayload({
    approvedBy: reviewerUserId,
    regionComment,
    schoolOrgPath: str(profile.school_org_path),
    school: str(profile.school),
    academicYear,
    coursePermissionId: str(profile.course_permission_id),
    summary,
    allocatedHours,
    lines,
    approvedAt,
    manualRosterPersonnelIds: nonHrmPersonnelIds,
  });
  const snapshotVersion = await insertStaffApprovedSnapshot({
    profileId: profile.id,
    schoolOrgPath: profile.school_org_path,
    coursePermissionId: profile.course_permission_id,
    approvedByUserId: reviewerUserId,
    payload: snapshotPayload,
    schoolLocalId,
    mainUnitLocalId,
    meta: {
      liveHourCapRevalidated: true,
      revisionOf: isStaffPostApprovalRevisionActive(profile.form_data),
    },
    client,
  });
  const approvedAssignment = { ...snapshotPayload, snapshotVersion };

  const prevForm =
    profile.form_data && typeof profile.form_data === 'object' && !Array.isArray(profile.form_data)
      ? { ...(profile.form_data as Record<string, unknown>) }
      : {};
  const prevRevision =
    prevForm.postApprovalRevision && typeof prevForm.postApprovalRevision === 'object'
      ? { ...(prevForm.postApprovalRevision as Record<string, unknown>) }
      : null;
  const nextForm: Record<string, unknown> = {
    ...prevForm,
    approvedAssignment,
    approvedAssignmentStale: false,
    officialSnapshotVersion: snapshotVersion,
    postApprovalRevision: prevRevision
      ? {
          ...prevRevision,
          active: false,
          closedAt: approvedAt,
          closedWithSnapshotVersion: snapshotVersion,
        }
      : prevForm.postApprovalRevision,
  };

  const updated = await client.query<CourseStaffAssignmentProfileRow>(
    `UPDATE internship.course_staff_assignment_profiles SET
       workflow_status = $2,
       flow_business_state = $2,
       region_status = 'approved',
       region_decision = 'approve',
       region_comment = $3,
       region_reviewer_user_id = $4,
       region_decided_at = NOW(),
       hour_cap_inside = $5,
       hour_cap_outside = $6,
       hour_cap_total = $7,
       hour_cap_allocated = $8,
       hour_cap_formula_version = $9,
       individual_hour_cap = $10,
       hrm_status = 'not_required',
       hrm_rejection_reason = '',
       hrm_submitted_at = NULL,
       hrm_submitted_by = NULL,
       hrm_responded_at = NULL,
       form_data = $11::jsonb,
       school_local_id = CASE WHEN BTRIM(school_local_id) = '' AND $12 <> '' THEN $12 ELSE school_local_id END,
       main_unit_local_id = CASE WHEN BTRIM(main_unit_local_id) = '' AND $13 <> '' THEN $13 ELSE main_unit_local_id END,
       updated_at = NOW()
     WHERE id = $1
       AND ${SQL_PROFILE_PENDING_REGION_WHERE}
     RETURNING *`,
    [
      profile.id,
      STAFF_ASSIGNMENT_APPROVED_STATUS,
      regionComment,
      reviewerUserId,
      summary.hourCapInside,
      summary.hourCapOutside,
      summary.hourCapTotal,
      allocatedHours,
      summary.formulaVersion,
      summary.individualHourCap,
      JSON.stringify(nextForm),
      schoolLocalId,
      mainUnitLocalId,
    ],
  );

  if ((updated.rowCount ?? 0) === 0) {
    throw new StaffAssignmentProfileConflictError(
      'پرونده دیگر در صف بررسی منطقه نیست یا مدیر هم‌زمان ویرایش کرده است.',
    );
  }

  const fresh = updated.rows[0] ?? profile;

  return {
    workflowStatus: STAFF_ASSIGNMENT_APPROVED_STATUS,
    linesCount: lines.length,
    allocatedHours,
    profile: fresh,
    event: {
      profileId: profile.id,
      action: 'region_approved',
      actorUserId: reviewerUserId,
      actorRole: 'region',
      fromStatus: profile.workflow_status,
      toStatus: STAFF_ASSIGNMENT_APPROVED_STATUS,
      comment: regionComment,
      meta: {
        linesCount: lines.length,
        allocatedHours,
        snapshotVersion,
        approvedAssignment,
        hrmSkipped: true,
        liveHourCapRevalidated: true,
      },
    },
  };
}

/**
 * ثبت نهایی پس از APPROVE منطقه — با قفل FOR UPDATE روی پرونده.
 */
export async function finalizeStaffAssignmentRegionApproval(input: {
  profile: CourseStaffAssignmentProfileRow;
  reviewerUserId: string;
  regionComment?: string;
}): Promise<RegionApprovalFinalizeResult> {
  const reviewerUserId = str(input.reviewerUserId);
  const regionComment = str(input.regionComment);
  const profileId = str(input.profile.id);

  const result = await runWithLockedStaffAssignmentProfile(profileId, async (client, locked) =>
    finalizeStaffAssignmentRegionApprovalLocked(client, locked, reviewerUserId, regionComment),
  );
  if (!result.event.meta?.idempotent) {
    await appendCourseStaffAssignmentEvent(result.event);
  }
  const { event: _event, ...out } = result;
  return out;
}

export async function applyStaffAssignmentRegionReturn(input: {
  profileId: string;
  reviewerUserId: string;
  regionComment: string;
  fromStatus?: string | null;
}): Promise<CourseStaffAssignmentProfileRow> {
  const profileId = str(input.profileId);
  const reviewerUserId = str(input.reviewerUserId);
  const regionComment = str(input.regionComment);
  const fromStatus = str(input.fromStatus);

  type ReturnLockedResult = {
    profile: CourseStaffAssignmentProfileRow;
    event?: Parameters<typeof appendCourseStaffAssignmentEvent>[0];
  };

  const lockedResult = await runWithLockedStaffAssignmentProfile<ReturnLockedResult>(
    profileId,
    async (client, locked) => {
      if (locked.workflow_status === 'region_returned') {
        return { profile: locked };
      }
      if (locked.workflow_status !== 'submitted_to_region' || hasStaffAssignmentRegionDecision(locked)) {
        throw new StaffAssignmentProfileConflictError('پرونده در وضعیت بررسی منطقه نیست.');
      }

      const updated = await client.query<CourseStaffAssignmentProfileRow>(
        `UPDATE internship.course_staff_assignment_profiles SET
           workflow_status = 'region_returned',
           flow_business_state = 'region_returned',
           region_status = 'returned',
           region_decision = 'return',
           region_comment = $2,
           region_reviewer_user_id = $3,
           region_decided_at = NOW(),
           updated_at = NOW()
         WHERE id = $1
           AND ${SQL_PROFILE_PENDING_REGION_WHERE}
         RETURNING *`,
        [locked.id, regionComment, reviewerUserId],
      );

      if ((updated.rowCount ?? 0) === 0) {
        throw new StaffAssignmentProfileConflictError('پرونده در وضعیت بررسی منطقه نیست.');
      }

      const fresh = updated.rows[0] ?? locked;

      return {
        profile: fresh,
        event: {
          profileId: locked.id,
          action: 'region_returned',
          actorUserId: reviewerUserId,
          actorRole: 'region',
          fromStatus: fromStatus || locked.workflow_status,
          toStatus: 'region_returned',
          comment: regionComment,
        },
      };
    },
  );

  if (lockedResult.event) {
    await appendCourseStaffAssignmentEvent(lockedResult.event);
  }
  return lockedResult.profile;
}

export const SQL_REGION_RETURN_EVENT_IN_CURRENT_CYCLE = `SELECT 1
   FROM internship.course_staff_assignment_events r
   WHERE r.profile_id = $1
     AND r.action = 'region_returned'
     AND r.created_at >= COALESCE(
       (SELECT MAX(s.created_at)
        FROM internship.course_staff_assignment_events s
        WHERE s.profile_id = $1 AND s.action = 'submitted_to_region'),
       '-infinity'::timestamp)
   LIMIT 1`;

/**
 * مسیر فلو: side-effect بازگشت وضعیت را region_returned می‌کند ولی رویداد/بررسی‌کننده/زمان تصمیم ثبت نمی‌شود.
 * یک رویداد region_returned برای هر چرخهٔ ارسال (idempotent زیر قفل).
 */
export async function recordFlowDrivenRegionReturn(input: {
  profileId: string;
  reviewerUserId: string;
  regionComment: string;
  fromStatus?: string | null;
}): Promise<void> {
  const profileId = str(input.profileId);
  const reviewerUserId = str(input.reviewerUserId);
  const regionComment = str(input.regionComment);
  const fromStatus = str(input.fromStatus) || 'submitted_to_region';

  await runWithLockedStaffAssignmentProfile<void>(profileId, async (client, locked) => {
    if (locked.workflow_status !== 'region_returned') return;
    await client.query(
      `UPDATE internship.course_staff_assignment_profiles SET
         region_comment = CASE WHEN $2 <> '' THEN $2 ELSE region_comment END,
         region_reviewer_user_id = CASE WHEN $3 <> '' THEN $3 ELSE region_reviewer_user_id END,
         region_decided_at = COALESCE(region_decided_at, NOW()),
         updated_at = NOW()
       WHERE id = $1`,
      [locked.id, regionComment, reviewerUserId],
    );
    const already = await client.query(SQL_REGION_RETURN_EVENT_IN_CURRENT_CYCLE, [locked.id]);
    if ((already.rowCount ?? 0) > 0) return;
    await appendCourseStaffAssignmentEvent(
      {
        profileId: locked.id,
        action: 'region_returned',
        actorUserId: reviewerUserId,
        actorRole: 'region',
        fromStatus,
        toStatus: 'region_returned',
        comment: regionComment,
      },
      client,
    );
  });
}

/** برای تست واحد — بدون transaction بیرونی */
export async function finalizeStaffAssignmentRegionApprovalInTx(
  client: PoolClient,
  profile: CourseStaffAssignmentProfileRow,
  reviewerUserId: string,
  regionComment: string,
): Promise<RegionApprovalFinalizeResult> {
  const result = await finalizeStaffAssignmentRegionApprovalLocked(
    client,
    profile,
    reviewerUserId,
    regionComment,
  );
  const { event: _event, ...out } = result;
  return out;
}

export { findProfileById };
