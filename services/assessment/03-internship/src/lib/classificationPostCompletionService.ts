/**
 * اثرات بین‌فرآیندی ویرایش کلاس تکمیل‌شده.
 * فلو کلاس دست نمی‌خورد. تارگت نمره فقط هنگام تغییر هنرجوی کلاس نهایی باطل می‌شود.
 */
import type { PoolClient } from 'pg';
import { pool, query } from '../db/index.js';
import {
  extraToJson,
  parseClassGradeExtra,
  type ClassGradeExtra,
} from './classGradeExtra.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import { appendClassGradeEvent } from './classGradeRepo.js';
import {
  CLASSIFICATION_GRADE_STALE_AFTER_ROSTER_FA,
  CLASSIFICATION_STAFF_STALE_AFTER_ROSTER_FA,
  CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  planClassificationDownstream,
  type ClassificationDomainDiff,
} from './classificationPostCompletion.js';
import {
  appendCourseStaffAssignmentEvent,
  findProfileByCourseAndSchool,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import {
  isSchoolAdminStaffScope,
  schoolAdminStaffCourseKey,
} from './courseStaffHourCap.js';
import { isStaffAssignmentFinalLockedStatus } from './staffAssignmentFlowKeys.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function staffProfileNeedsHourCapReview(
  profile: Pick<CourseStaffAssignmentProfileRow, 'workflow_status' | 'hour_cap_allocated'> | null | undefined,
): boolean {
  if (!profile) return false;
  const st = str(profile.workflow_status);
  if (isStaffAssignmentFinalLockedStatus(st)) return true;
  if ((Number(profile.hour_cap_allocated) || 0) > 0) return true;
  return st !== '' && st !== 'not_started' && st !== 'eligible';
}

export type ClassificationPostCompletionEffects = {
  rosterChanged: boolean;
  metaChanged: boolean;
  gradesTargetInvalidated: boolean;
  gradesPruned: boolean;
  staffHourCapStale: boolean;
};

type Queryable = { query: PoolClient['query'] };

async function loadGradeProfile(
  db: Queryable,
  operationalClassId: string,
): Promise<{ id: string; workflow_status: string; extra: unknown } | null> {
  const r = await db.query<{ id: string; workflow_status: string; extra: unknown }>(
    `SELECT id, workflow_status, extra
     FROM internship.class_grade_profiles
     WHERE operational_class_id = $1::uuid
     LIMIT 1`,
    [operationalClassId],
  );
  return r.rows[0] ?? null;
}

async function clearTargetSyncedAt(db: Queryable, profileId: string): Promise<number> {
  const r = await db.query(
    `UPDATE internship.class_student_grades
     SET target_synced_at = NULL, updated_at = NOW()
     WHERE profile_id = $1::uuid`,
    [profileId],
  );
  return r.rowCount ?? 0;
}

export async function applyClassificationGradeTargetInvalidation(input: {
  db: Queryable;
  operationalClassId: string;
  actorUserId: string;
  diff: ClassificationDomainDiff;
}): Promise<{ profileId: string; clearedRowCount: number }> {
  const classId = str(input.operationalClassId);
  const profile = await loadGradeProfile(input.db, classId);
  if (!profile) {
    throw new Error(CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA);
  }
  if (!isClassGradeFinalLocked(profile.workflow_status)) {
    throw new Error(CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA);
  }

  let clearedRowCount = 0;
  try {
    clearedRowCount = await clearTargetSyncedAt(input.db, profile.id);
  } catch {
    throw new Error(CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA);
  }

  const nowIso = new Date().toISOString();
  const extra = parseClassGradeExtra(profile.extra);
  const nextExtra: ClassGradeExtra = {
    ...extra,
    classificationRosterStale: {
      active: true,
      at: nowIso,
      by: str(input.actorUserId),
      operationalClassId: classId,
      addedStudentIds: input.diff.addedStudentIds,
      removedStudentIds: input.diff.removedStudentIds,
      targetSyncCleared: true,
    },
  };

  const updated = await input.db.query(
    `UPDATE internship.class_grade_profiles
     SET extra = $2::jsonb, updated_at = NOW()
     WHERE id = $1::uuid
     RETURNING id`,
    [profile.id, JSON.stringify(extraToJson(nextExtra))],
  );
  if (!updated.rows[0]) {
    throw new Error(CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA);
  }

  await appendClassGradeEvent(
    {
      profileId: profile.id,
      operationalClassId: classId,
      action: 'classification_roster_stale',
      actorUserId: str(input.actorUserId),
      actorRole: 'manager',
      fromStatus: profile.workflow_status,
      toStatus: profile.workflow_status,
      comment: CLASSIFICATION_GRADE_STALE_AFTER_ROSTER_FA,
      meta: {
        addedStudentIds: input.diff.addedStudentIds,
        removedStudentIds: input.diff.removedStudentIds,
        targetSyncCleared: true,
        clearedRowCount,
        keepGradeRows: true,
      },
    },
    input.db as PoolClient,
  );

  return { profileId: profile.id, clearedRowCount };
}

export async function markStaffHourCapStaleAfterClassificationRoster(input: {
  schoolOrgPath: string;
  academicYear: string;
  coursePermissionId: string;
  operationalClassId: string;
  actorUserId: string;
  previousStudentCount: number;
  nextStudentCount: number;
}): Promise<boolean> {
  const school = str(input.schoolOrgPath);
  const year = str(input.academicYear);
  if (!school || !year) return false;

  let profile = null as Awaited<ReturnType<typeof findProfileByCourseAndSchool>>;
  try {
    profile = await findProfileByCourseAndSchool(schoolAdminStaffCourseKey(year), school);
  } catch {
    profile = null;
  }
  if (!profile && str(input.coursePermissionId) && !isSchoolAdminStaffScope(input.coursePermissionId)) {
    profile = await findProfileByCourseAndSchool(str(input.coursePermissionId), school);
  }
  if (!profile) return false;
  if (!staffProfileNeedsHourCapReview(profile)) return false;

  const fd =
    profile.form_data && typeof profile.form_data === 'object'
      ? { ...profile.form_data }
      : ({} as Record<string, unknown>);
  fd.classificationRosterStale = {
    active: true,
    at: new Date().toISOString(),
    by: str(input.actorUserId),
    operationalClassId: str(input.operationalClassId),
    previousStudentCount: input.previousStudentCount,
    nextStudentCount: input.nextStudentCount,
  };

  await query(
    `UPDATE internship.course_staff_assignment_profiles
     SET form_data = $2::jsonb, updated_at = NOW()
     WHERE id = $1`,
    [profile.id, JSON.stringify(fd)],
  );
  await appendCourseStaffAssignmentEvent({
    profileId: profile.id,
    action: 'classification_roster_stale',
    actorUserId: str(input.actorUserId),
    actorRole: 'manager',
    fromStatus: profile.workflow_status,
    toStatus: profile.workflow_status,
    comment: CLASSIFICATION_STAFF_STALE_AFTER_ROSTER_FA,
    meta: {
      operationalClassId: str(input.operationalClassId),
      previousStudentCount: input.previousStudentCount,
      nextStudentCount: input.nextStudentCount,
    },
  });
  return true;
}

export async function loadClassificationDownstreamContext(input: {
  operationalClassId: string;
  schoolOrgPath: string;
  academicYear: string;
  coursePermissionId: string;
}): Promise<{ gradesFinalized: boolean; staffFinalLocked: boolean; staffAssignmentActive: boolean }> {
  const grade = await loadGradeProfile(pool, str(input.operationalClassId));
  const gradesFinalized = !!grade && isClassGradeFinalLocked(grade.workflow_status);

  let staffProfile = null as Awaited<ReturnType<typeof findProfileByCourseAndSchool>>;
  const school = str(input.schoolOrgPath);
  const year = str(input.academicYear);
  if (school && year) {
    try {
      staffProfile = await findProfileByCourseAndSchool(schoolAdminStaffCourseKey(year), school);
    } catch {
      staffProfile = null;
    }
  }
  if (!staffProfile && str(input.coursePermissionId) && !isSchoolAdminStaffScope(input.coursePermissionId)) {
    staffProfile = await findProfileByCourseAndSchool(str(input.coursePermissionId), school);
  }
  const staffFinalLocked = !!staffProfile && isStaffAssignmentFinalLockedStatus(staffProfile.workflow_status);
  const staffAssignmentActive = staffProfileNeedsHourCapReview(staffProfile);

  return { gradesFinalized, staffFinalLocked, staffAssignmentActive };
}

export function classificationDownstreamPlanFromDiff(
  diff: ClassificationDomainDiff,
  ctx: { gradesFinalized: boolean; staffFinalLocked: boolean; staffAssignmentActive?: boolean },
) {
  return planClassificationDownstream({
    rosterChanged: diff.rosterChanged,
    studentCountChanged: diff.studentCountChanged,
    gradesFinalized: ctx.gradesFinalized,
    staffFinalLocked: ctx.staffFinalLocked,
    staffAssignmentActive: ctx.staffAssignmentActive,
  });
}

export async function readClassificationGradeStaleFlag(
  operationalClassId: string,
): Promise<boolean> {
  const profile = await loadGradeProfile(pool, str(operationalClassId));
  if (!profile) return false;
  return parseClassGradeExtra(profile.extra).classificationRosterStale?.active === true;
}
