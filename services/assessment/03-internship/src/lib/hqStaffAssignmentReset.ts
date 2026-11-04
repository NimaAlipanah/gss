/**
 * ریست ستاد — فرآیند تخصیص نیروی اداری (internship.staff.assignment.v1 / F07).
 * soft-reset: ردیف پروفایل برای سال تحصیلی حفظ می‌شود.
 */
import { query } from '../db/index.js';
import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  deleteFlowInstance,
} from './hqInternshipReset.js';
import {
  STAFF_ASSIGNMENT_FLOW_KEY,
  staffAssignmentSubjectId,
} from './staffAssignmentFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';
import {
  appendCourseStaffAssignmentEvent,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import {
  academicYearsMatch,
  isSchoolAdminStaffScope,
  parseSchoolAdminStaffAcademicYear,
  sqlCanonicalSchoolAdminStaffCourse,
} from './courseStaffHourCap.js';
import { sqlActiveStaffAssignmentProfiles } from './adminStaffProfileConsolidation.js';

export const STAFF_ASSIGNMENT_FLOW_TITLE_FA =
  INTERNSHIP_PUBLISHED_FLOW_LABELS[STAFF_ASSIGNMENT_FLOW_KEY] || 'تخصیص نیروی اداری';

export { HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT, HQ_RESET_CANDIDATES_PAGE_SIZE_MAX };

/** فقط پروفایل‌هایی که واقعاً چیزی برای ریست دارند */
const STAFF_RESET_CANDIDATE_SQL = `(
  csp.workflow_status NOT IN ('not_started', 'eligible')
  OR NULLIF(BTRIM(COALESCE(csp.flow_instance_id, '')), '') IS NOT NULL
  OR COALESCE(csp.hour_cap_allocated, 0) > 0
  OR COALESCE(csp.region_status, 'none') <> 'none'
  OR COALESCE(csp.hrm_status, 'draft') NOT IN ('draft', 'none')
)`;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type HqStaffAssignmentResetFilters = {
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  academicYear: string;
  workflowStatus: string;
  limit: number;
  offset: number;
};

function buildProfileWhere(filters: HqStaffAssignmentResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    sqlActiveStaffAssignmentProfiles('csp'),
    sqlCanonicalSchoolAdminStaffCourse('csp'),
    STAFF_RESET_CANDIDATE_SQL,
  ];

  if (filters.provincePath) {
    clauses.push(`(
      csp.province ILIKE $${p} || '%'
      OR csp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      csp.region ILIKE $${p} || '%'
      OR csp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      csp.school ILIKE '%' || $${p} || '%'
      OR csp.school_org_path ILIKE '%' || $${p} || '%'
      OR csp.school_local_id ILIKE '%' || $${p} || '%'
      OR csp.main_unit_local_id ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`csp.academic_year ILIKE '%' || $${p} || '%'`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.workflowStatus) {
    clauses.push(`csp.workflow_status = $${p}`);
    params.push(filters.workflowStatus);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

export async function listHqStaffAssignmentResetCandidates(filters: HqStaffAssignmentResetFilters) {
  const { where, params, nextParam } = buildProfileWhere(filters);
  const countR = await query<{ total: string }>(
    `SELECT COUNT(*)::int AS total
     FROM internship.course_staff_assignment_profiles csp
     ${where}`,
    params,
  );
  const total = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

  const listParams = [...params, filters.limit, filters.offset];
  const r = await query<Record<string, unknown>>(
    `
    SELECT
      csp.id AS profile_id,
      csp.course_permission_id,
      csp.school_org_path,
      csp.school,
      csp.province,
      csp.region,
      csp.academic_year,
      csp.timing_permission_id,
      csp.workflow_status,
      csp.flow_key,
      csp.flow_instance_id,
      csp.current_node,
      csp.flow_business_state,
      csp.tracking_code,
      csp.hour_cap_total,
      csp.hour_cap_allocated,
      csp.region_status,
      csp.hrm_status,
      csp.updated_at,
      csp.created_at
    FROM internship.course_staff_assignment_profiles csp
    ${where}
    ORDER BY csp.updated_at DESC NULLS LAST
    LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `,
    listParams,
  );

  return {
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
    },
    courseStaffProfiles: r.rows,
    flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    flowTitleFa: STAFF_ASSIGNMENT_FLOW_TITLE_FA,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      page: filters.limit > 0 ? Math.floor(filters.offset / filters.limit) + 1 : 1,
      totalPages: filters.limit > 0 ? Math.max(1, Math.ceil(total / filters.limit)) : 1,
      total,
    },
  };
}

async function resolveInitialWorkflowStatus(
  coursePermissionId: string,
  schoolOrgPath: string,
  academicYear: string,
): Promise<'not_started' | 'eligible'> {
  const course = str(coursePermissionId);
  const school = str(schoolOrgPath);
  if (!course || !school) return 'not_started';

  let ay = str(academicYear);
  const ayFromKey = parseSchoolAdminStaffAcademicYear(course);
  if (ayFromKey) ay = ayFromKey;
  const schoolScope = isSchoolAdminStaffScope(course);

  if (schoolScope) {
    const classified = await query<{ academic_year: string }>(
      `SELECT academic_year
       FROM internship.operational_classes
       WHERE school_org_path = $1
         AND classification_complete = true
         AND status NOT IN ('archived', 'deleted')`,
      [school],
    );
    const hasClassified = classified.rows.some((row) => academicYearsMatch(row.academic_year, ay));
    return hasClassified ? 'eligible' : 'not_started';
  }

  const classified = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.operational_classes
     WHERE course_permission_id = $1
       AND school_org_path = $2
       AND classification_complete = true
       AND status NOT IN ('archived', 'deleted')`,
    [course, school],
  );
  return (classified.rows[0]?.c ?? 0) > 0 ? 'eligible' : 'not_started';
}

export async function resetCourseStaffProfile(
  profileId: string,
  opts?: { actorUserId?: string | null },
): Promise<{
  profileId: string;
  subjectId: string;
  deletedFlowInstance: boolean;
  initialWorkflowStatus: string;
}> {
  const id = str(profileId);
  if (!id) throw new Error('profileId الزامی است');

  const chk = await query<CourseStaffAssignmentProfileRow>(
    `SELECT * FROM internship.course_staff_assignment_profiles WHERE id = $1`,
    [id],
  );
  const row = chk.rows[0];
  if (!row) throw new Error('پروفایل تخصیص نیرو یافت نشد');

  const flowKey = str(row.flow_key);
  if (flowKey && flowKey !== STAFF_ASSIGNMENT_FLOW_KEY) {
    throw new Error('این ردیف از فرآیند تخصیص نیروی اداری نیست');
  }

  const subjectId =
    staffAssignmentSubjectId(row.course_permission_id, row.school_org_path) ||
    `csp:${row.course_permission_id}@${row.school_org_path}`;

  const instanceId = str(row.flow_instance_id);
  let deletedFlowInstance = false;
  if (instanceId) {
    const flowDel = await deleteFlowInstance(instanceId);
    if (!flowDel.ok) {
      throw new Error('حذف نمونهٔ فلو ناموفق بود؛ ردیف دامنه دست‌نخورده است');
    }
    deletedFlowInstance = true;
  }

  const course = str(row.course_permission_id);
  const school = str(row.school_org_path);

  await query(
    `UPDATE internship.course_admin_staff_assignments
     SET status = 'removed', updated_at = NOW()
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'`,
    [course, school],
  );

  const initialWorkflowStatus = await resolveInitialWorkflowStatus(
    course,
    school,
    str(row.academic_year),
  );
  const fromStatus = str(row.workflow_status);

  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       workflow_status = $2,
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       flow_business_state = NULL,
       tracking_code = NULL,
       form_data = '{}'::jsonb,
       hour_cap_allocated = 0,
       region_status = 'none',
       region_decision = NULL,
       region_comment = '',
       region_reviewer_user_id = NULL,
       region_decided_at = NULL,
       hrm_status = 'draft',
       hrm_rejection_reason = '',
       hrm_submitted_at = NULL,
       hrm_submitted_by = NULL,
       hrm_responded_at = NULL,
       updated_at = NOW()
     WHERE id = $1`,
    [id, initialWorkflowStatus],
  );

  await appendCourseStaffAssignmentEvent({
    profileId: id,
    action: 'hq_soft_reset',
    actorUserId: opts?.actorUserId ? str(opts.actorUserId) : null,
    actorRole: 'hq',
    fromStatus,
    toStatus: initialWorkflowStatus,
    comment: 'ریست ستاد — soft-reset پروفایل تخصیص نیروی اداری',
    meta: {
      subjectId,
      deletedFlowInstance,
      previousFlowInstanceId: instanceId || null,
      noteFa: 'ریست تخصیص اداری کلاس‌بندی را حذف نمی‌کند',
    },
  });

  return {
    profileId: id,
    subjectId,
    deletedFlowInstance,
    initialWorkflowStatus,
  };
}

export async function resetCourseStaffProfilesBulk(
  profileIds: string[],
  opts?: { actorUserId?: string | null },
): Promise<{
  reset: number;
  failed: Array<{ profileId: string; message: string }>;
}> {
  const ids = [...new Set(profileIds.map((v) => str(v)).filter(Boolean))];
  let reset = 0;
  const failed: Array<{ profileId: string; message: string }> = [];
  for (const id of ids) {
    try {
      await resetCourseStaffProfile(id, opts);
      reset += 1;
    } catch (e) {
      failed.push({
        profileId: id,
        message: e instanceof Error ? e.message : 'خطای ناشناخته',
      });
    }
  }
  return { reset, failed };
}
