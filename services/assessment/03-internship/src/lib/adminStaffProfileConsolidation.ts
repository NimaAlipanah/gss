/**
 * تجمیع پروفایل‌های F07: یک پروفایل canonical به‌ازای مدرسه+سال.
 * مدل‌های قدیمی (کلید برهنه / دوره‌محور) retire می‌شوند — نه فقط فیلتر UI.
 */
import { query } from '../db/index.js';
import { deleteFlowInstance } from './hqInternshipReset.js';
import {
  SCHOOL_ADMIN_STAFF_COURSE_KEY,
  SCHOOL_ADMIN_STAFF_KEY_PREFIX,
  isCanonicalSchoolAdminStaffCourseKey,
  sqlCanonicalSchoolAdminStaffCourse,
} from './courseStaffHourCap.js';
import {
  appendCourseStaffAssignmentEvent,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import { staffAssignmentSubjectId } from './staffAssignmentFlowKeys.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** وضعیت آرشیو منطقی — از کارتابل/رصد/ریست فعال حذف می‌شود */
export const STAFF_PROFILE_SUPERSEDED_STATUS = 'superseded';

export function sqlActiveStaffAssignmentProfiles(alias = 'csp'): string {
  return `(${alias}.workflow_status IS DISTINCT FROM '${STAFF_PROFILE_SUPERSEDED_STATUS}')`;
}

function isLegacyAdminStaffCourseKey(coursePermissionId: string): boolean {
  const id = str(coursePermissionId);
  if (!id) return false;
  if (id === SCHOOL_ADMIN_STAFF_COURSE_KEY) return true;
  if (isCanonicalSchoolAdminStaffCourseKey(id)) return false;
  return true;
}

async function supersedeOneProfile(
  row: CourseStaffAssignmentProfileRow,
  opts: { keepProfileId: string; keepCoursePermissionId: string; actorUserId?: string | null },
): Promise<void> {
  const id = str(row.id);
  const course = str(row.course_permission_id);
  const school = str(row.school_org_path);
  if (!id || id === opts.keepProfileId) return;
  if (str(row.workflow_status) === STAFF_PROFILE_SUPERSEDED_STATUS) return;

  const instanceId = str(row.flow_instance_id);
  if (instanceId) {
    await deleteFlowInstance(instanceId);
  }

  await query(
    `UPDATE internship.course_admin_staff_assignments
     SET status = 'removed', updated_at = NOW()
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'`,
    [course, school],
  );

  const fromStatus = str(row.workflow_status);
  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       workflow_status = $2,
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       flow_business_state = $2,
       tracking_code = NULL,
       region_status = 'none',
       region_decision = NULL,
       region_comment = '',
       region_reviewer_user_id = NULL,
       region_decided_at = NULL,
       hrm_status = 'draft',
       hrm_rejection_reason = 'superseded',
       updated_at = NOW(),
       extra = COALESCE(extra, '{}'::jsonb) || $3::jsonb
     WHERE id = $1`,
    [
      id,
      STAFF_PROFILE_SUPERSEDED_STATUS,
      JSON.stringify({
        supersededAt: new Date().toISOString(),
        supersededByProfileId: opts.keepProfileId,
        supersededByCoursePermissionId: opts.keepCoursePermissionId,
        previousCoursePermissionId: course,
      }),
    ],
  );

  await appendCourseStaffAssignmentEvent({
    profileId: id,
    action: 'superseded_by_canonical',
    actorUserId: opts.actorUserId ? str(opts.actorUserId) : null,
    actorRole: 'system',
    fromStatus,
    toStatus: STAFF_PROFILE_SUPERSEDED_STATUS,
    comment: 'پروفایل منسوخ F07 — مدل آموزشگاه+سال جایگزین شد',
    meta: {
      keepProfileId: opts.keepProfileId,
      keepCoursePermissionId: opts.keepCoursePermissionId,
      subjectId: staffAssignmentSubjectId(course, school),
      previousFlowInstanceId: instanceId || null,
    },
  });
}

/**
 * پس از ensure پروفایل canonical: پروفایل‌های قدیمی همان مدرسه را retire کن.
 * کلیدهای سال‌محور دیگر (سال متفاوت) دست‌نخورده می‌مانند.
 */
export async function retireLegacyAdminStaffProfilesForSchool(input: {
  schoolOrgPath: string;
  keepProfileId: string;
  keepCoursePermissionId: string;
  actorUserId?: string | null;
}): Promise<{ retiredCount: number }> {
  const school = str(input.schoolOrgPath);
  const keepId = str(input.keepProfileId);
  const keepCourse = str(input.keepCoursePermissionId);
  if (!school || !keepId || !isCanonicalSchoolAdminStaffCourseKey(keepCourse)) {
    return { retiredCount: 0 };
  }

  const r = await query<CourseStaffAssignmentProfileRow>(
    `SELECT * FROM internship.course_staff_assignment_profiles
     WHERE school_org_path = $1
       AND id <> $2
       AND workflow_status IS DISTINCT FROM $3
       AND (
         course_permission_id = $4
         OR course_permission_id NOT LIKE $5
       )`,
    [
      school,
      keepId,
      STAFF_PROFILE_SUPERSEDED_STATUS,
      SCHOOL_ADMIN_STAFF_COURSE_KEY,
      `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}%`,
    ],
  );

  let retiredCount = 0;
  for (const row of r.rows) {
    if (!isLegacyAdminStaffCourseKey(row.course_permission_id)) continue;
    await supersedeOneProfile(row, {
      keepProfileId: keepId,
      keepCoursePermissionId: keepCourse,
      actorUserId: input.actorUserId,
    });
    retiredCount += 1;
  }
  return { retiredCount };
}

/**
 * برای هر مدرسه که پروفایل canonical دارد، پروفایل‌های منسوخ را retire می‌کند.
 */
export async function consolidateLegacyAdminStaffProfiles(opts?: {
  schoolOrgPath?: string;
  limitSchools?: number;
}): Promise<{ schoolsProcessed: number; retiredCount: number }> {
  const schoolFilter = str(opts?.schoolOrgPath);
  const limit = Math.max(1, Math.min(500, opts?.limitSchools ?? 200));
  const params: unknown[] = [STAFF_PROFILE_SUPERSEDED_STATUS];
  let schoolClause = '';
  if (schoolFilter) {
    params.push(schoolFilter);
    schoolClause = ` AND school_org_path = $${params.length}`;
  }

  const schoolsR = await query<{ school_org_path: string; id: string; course_permission_id: string }>(
    `SELECT DISTINCT ON (school_org_path) school_org_path, id, course_permission_id
     FROM internship.course_staff_assignment_profiles
     WHERE ${sqlCanonicalSchoolAdminStaffCourse('')}
       AND workflow_status IS DISTINCT FROM $1
       ${schoolClause}
     ORDER BY school_org_path, updated_at DESC NULLS LAST
     LIMIT ${limit}`,
    params,
  );

  let retiredCount = 0;
  for (const row of schoolsR.rows) {
    const result = await retireLegacyAdminStaffProfilesForSchool({
      schoolOrgPath: row.school_org_path,
      keepProfileId: row.id,
      keepCoursePermissionId: row.course_permission_id,
    });
    retiredCount += result.retiredCount;
  }
  return { schoolsProcessed: schoolsR.rows.length, retiredCount };
}
