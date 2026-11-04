import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import { queryOnClient } from './staffAssignmentProfileLock.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';
import { staffHourCapMismatchApiFields } from './staffHourCapMismatch.js';
import {
  staffAssignmentSubjectId,
  type CourseStaffWorkflowStatus,
} from './staffAssignmentFlowKeys.js';
import {
  academicYearsMatch,
  computeCourseHourCapSummary,
  isSchoolAdminStaffScope,
  parseSchoolAdminStaffAcademicYear,
  persistHourCapOnProfile,
  schoolAdminStaffCourseKey,
} from './courseStaffHourCap.js';
import { resolveCoursePermissionContext } from './classClassificationRepo.js';
import { currentShamsiYear } from './shamsiCalendar.js';

export type CourseStaffAssignmentProfileRow = {
  id: string;
  course_permission_id: string;
  school_org_path: string;
  school: string;
  province: string;
  region: string;
  academic_year: string;
  timing_permission_id: string;
  workflow_status: string;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  flow_business_state: string | null;
  tracking_code: string | null;
  form_data: Record<string, unknown>;
  hour_cap_inside: string;
  hour_cap_outside: string;
  hour_cap_total: string;
  hour_cap_allocated: string;
  hour_cap_formula_version: string;
  individual_hour_cap: string;
  region_status: string;
  region_decision: string | null;
  region_comment: string;
  region_reviewer_user_id: string | null;
  region_decided_at: string | null;
  hrm_status: string;
  hrm_rejection_reason: string;
  hrm_submitted_at: string | null;
  hrm_submitted_by: string | null;
  hrm_responded_at: string | null;
  extra: Record<string, unknown>;
  school_ownership?: string;
  organizationtype_id?: number | null;
  school_local_id?: string;
  main_unit_local_id?: string;
  created_at: string;
  updated_at: string;
};

export async function persistSchoolOwnershipSnapshot(
  profileId: string,
  snapshot: {
    schoolOwnership: string;
    organizationTypeId: number | null;
    schoolLocalId?: string;
    mainUnitLocalId?: string;
  },
  client?: PoolClient,
): Promise<void> {
  const id = str(profileId);
  if (!id || !str(snapshot.schoolOwnership)) return;
  await queryOnClient(
    client,
    `UPDATE internship.course_staff_assignment_profiles
     SET school_ownership = $2,
         organizationtype_id = $3,
         school_local_id = CASE WHEN $4 <> '' THEN $4 ELSE school_local_id END,
         main_unit_local_id = CASE WHEN $5 <> '' THEN $5 ELSE main_unit_local_id END,
         updated_at = NOW()
     WHERE id = $1::uuid`,
    [
      id,
      snapshot.schoolOwnership,
      snapshot.organizationTypeId,
      str(snapshot.schoolLocalId),
      str(snapshot.mainUnitLocalId),
    ],
  );
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** کد پیگیری تخصیص نیروی اداری: STA-{سال شمسی}-{۸ کاراکتر اول uuid} */
export function buildStaffAssignmentTrackingCode(profileId: string): string {
  const year = currentShamsiYear();
  const short = str(profileId).replace(/-/g, '').slice(0, 8).toUpperCase();
  return short ? `STA-${year}-${short}` : `STA-${year}`;
}

export async function ensureCourseStaffAssignmentTrackingCode(
  row: CourseStaffAssignmentProfileRow,
): Promise<CourseStaffAssignmentProfileRow> {
  if (str(row.tracking_code)) return row;
  const code = buildStaffAssignmentTrackingCode(row.id);
  await query(
    `UPDATE internship.course_staff_assignment_profiles
     SET tracking_code = $2, updated_at = NOW()
     WHERE id = $1::uuid
       AND (tracking_code IS NULL OR BTRIM(tracking_code) = '')`,
    [row.id, code],
  );
  return { ...row, tracking_code: code };
}

export function profileSubjectId(row: CourseStaffAssignmentProfileRow): string {
  return staffAssignmentSubjectId(row.course_permission_id, row.school_org_path);
}

export function rowToApiProfile(row: CourseStaffAssignmentProfileRow): Record<string, unknown> {
  const allocated = Number(row.hour_cap_allocated) || 0;
  const storedCap = Number(row.hour_cap_total) || 0;
  const mismatch = staffHourCapMismatchApiFields({
    hasAssignment:
      allocated > 0 ||
      !['', 'not_started', 'eligible'].includes(String(row.workflow_status || '').trim()),
    allocatedHours: allocated,
    storedHourCapTotal: storedCap,
    liveHourCapTotal: storedCap,
    formData: row.form_data,
  });
  return {
    id: row.id,
    subjectId: profileSubjectId(row),
    coursePermissionId: row.course_permission_id,
    schoolOrgPath: row.school_org_path,
    school: row.school,
    province: row.province,
    region: row.region,
    academicYear: row.academic_year,
    timingPermissionId: row.timing_permission_id,
    workflowStatus: row.workflow_status,
    flowKey: row.flow_key,
    flowInstanceId: row.flow_instance_id,
    currentNode: row.current_node,
    flowBusinessState: row.flow_business_state,
    trackingCode: row.tracking_code || buildStaffAssignmentTrackingCode(row.id),
    formData: row.form_data,
    hourCapInside: Number(row.hour_cap_inside) || 0,
    hourCapOutside: Number(row.hour_cap_outside) || 0,
    hourCapTotal: Number(row.hour_cap_total) || 0,
    hourCapAllocated: Number(row.hour_cap_allocated) || 0,
    hourCapFormulaVersion: row.hour_cap_formula_version,
    individualHourCap: Number(row.individual_hour_cap) || 146,
    regionStatus: row.region_status,
    regionDecision: row.region_decision,
    regionComment: row.region_comment,
    hrmStatus: row.hrm_status,
    hrmRejectionReason: row.hrm_rejection_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...mismatch,
  };
}

export async function rowToApiProfileWithLiveHourCap(
  row: CourseStaffAssignmentProfileRow,
): Promise<Record<string, unknown>> {
  const live = await computeCourseHourCapSummary(row.course_permission_id, row.school_org_path);
  const allocated = Number(live.hourCapAllocated) || Number(row.hour_cap_allocated) || 0;
  return {
    ...rowToApiProfile(row),
    hourCapInside: live.hourCapInside,
    hourCapOutside: live.hourCapOutside,
    hourCapTotal: live.hourCapTotal,
    hourCapAllocated: allocated,
    hourCapRemaining: live.hourCapRemaining,
    ...staffHourCapMismatchApiFields({
      hasAssignment:
        allocated > 0 ||
        !['', 'not_started', 'eligible'].includes(String(row.workflow_status || '').trim()),
      allocatedHours: allocated,
      storedHourCapTotal: Number(row.hour_cap_total) || 0,
      liveHourCapTotal: live.hourCapTotal,
      formData: row.form_data,
    }),
  };
}

export async function findProfileByCourseAndSchool(
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<CourseStaffAssignmentProfileRow | null> {
  const course = str(coursePermissionId);
  const school = str(schoolOrgPath);
  if (!course || !school) return null;
  const r = await query<CourseStaffAssignmentProfileRow>(
    `SELECT * FROM internship.course_staff_assignment_profiles
     WHERE course_permission_id = $1 AND school_org_path = $2
     LIMIT 1`,
    [course, school],
  );
  return r.rows[0] ?? null;
}

export async function findProfileByFlowInstanceId(
  flowInstanceId: string,
): Promise<CourseStaffAssignmentProfileRow | null> {
  const instanceId = str(flowInstanceId);
  if (!instanceId) return null;
  const r = await query<CourseStaffAssignmentProfileRow>(
    `SELECT * FROM internship.course_staff_assignment_profiles
     WHERE flow_instance_id = $1 LIMIT 1`,
    [instanceId],
  );
  return r.rows[0] ?? null;
}

export async function enrichProfileOrgContext(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
): Promise<CourseStaffAssignmentProfileRow> {
  const schoolOrgPath = str(profile.school_org_path);
  if (!schoolOrgPath) return profile;

  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
  const paths = [schoolOrgPath, provincePath, regionPath].filter(Boolean);
  const organNames = await fetchOrganNamesByPathsMap(req, paths);

  const course =
    profile.course_permission_id && !isSchoolAdminStaffScope(profile.course_permission_id)
      ? await resolveCoursePermissionContext(req, profile.course_permission_id)
      : null;

  const school = str(profile.school) || str(organNames[schoolOrgPath]) || str(course?.schoolName);
  const province = str(profile.province) || str(organNames[provincePath]);
  const region = str(profile.region) || str(organNames[regionPath]);
  const academicYear = str(profile.academic_year) || str(course?.academicYear);
  const timingPermissionId = str(profile.timing_permission_id) || str(course?.timingPermissionId);

  if (
    school === str(profile.school) &&
    province === str(profile.province) &&
    region === str(profile.region) &&
    academicYear === str(profile.academic_year) &&
    timingPermissionId === str(profile.timing_permission_id)
  ) {
    return profile;
  }

  const r = await query<CourseStaffAssignmentProfileRow>(
    `UPDATE internship.course_staff_assignment_profiles SET
       school = COALESCE(NULLIF($2, ''), school),
       province = COALESCE(NULLIF($3, ''), province),
       region = COALESCE(NULLIF($4, ''), region),
       academic_year = COALESCE(NULLIF($5, ''), academic_year),
       timing_permission_id = COALESCE(NULLIF($6, ''), timing_permission_id),
       updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [profile.id, school, province, region, academicYear, timingPermissionId],
  );
  return r.rows[0] ?? profile;
}

export async function findProfileById(id: string): Promise<CourseStaffAssignmentProfileRow | null> {
  const profileId = str(id);
  if (!profileId) return null;
  const r = await query<CourseStaffAssignmentProfileRow>(
    `SELECT * FROM internship.course_staff_assignment_profiles WHERE id = $1 LIMIT 1`,
    [profileId],
  );
  const row = r.rows[0] ?? null;
  if (!row) return null;
  return ensureCourseStaffAssignmentTrackingCode(row);
}

export type EnsureProfileInput = {
  coursePermissionId: string;
  schoolOrgPath: string;
  school?: string;
  province?: string;
  region?: string;
  academicYear?: string;
  timingPermissionId?: string;
  workflowStatus?: CourseStaffWorkflowStatus;
};

/**
 * پروفایل F07 را idempotent می‌سازد یا برمی‌گرداند.
 * subject = csp:{coursePermissionId}@{schoolOrgPath}
 */
export async function ensureCourseStaffAssignmentProfile(
  input: EnsureProfileInput,
): Promise<CourseStaffAssignmentProfileRow> {
  const existing = await findProfileByCourseAndSchool(input.coursePermissionId, input.schoolOrgPath);
  if (existing) return ensureCourseStaffAssignmentTrackingCode(existing);

  const r = await query<CourseStaffAssignmentProfileRow>(
    `INSERT INTO internship.course_staff_assignment_profiles (
       course_permission_id, school_org_path, school, province, region,
       academic_year, timing_permission_id, workflow_status
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (course_permission_id, school_org_path) DO UPDATE
       SET updated_at = NOW()
     RETURNING *`,
    [
      str(input.coursePermissionId),
      str(input.schoolOrgPath),
      str(input.school),
      str(input.province),
      str(input.region),
      str(input.academicYear),
      str(input.timingPermissionId),
      str(input.workflowStatus) || 'not_started',
    ],
  );
  return ensureCourseStaffAssignmentTrackingCode(r.rows[0]!);
}

export async function refreshProfileWorkflowEligibility(
  coursePermissionId: string,
  schoolOrgPath: string,
  req?: AuthenticatedRequest,
  academicYearHint?: string,
): Promise<CourseStaffAssignmentProfileRow | null> {
  const school = str(schoolOrgPath);
  if (!school) return null;

  let course = str(coursePermissionId);
  let academicYear = str(academicYearHint);
  if (!course && academicYear) {
    course = schoolAdminStaffCourseKey(academicYear);
  }
  const ayFromKey = parseSchoolAdminStaffAcademicYear(course);
  if (ayFromKey) academicYear = ayFromKey;
  if (!course) return null;

  const schoolScope = isSchoolAdminStaffScope(course);

  const classified = schoolScope
    ? await query<{ academic_year: string; classification_complete: boolean }>(
        `SELECT academic_year, classification_complete
         FROM internship.operational_classes
         WHERE school_org_path = $1
           AND classification_complete = true
           AND status NOT IN ('archived', 'deleted')`,
        [school],
      )
    : await query<{ c: number }>(
        `SELECT COUNT(*)::int AS c
         FROM internship.operational_classes
         WHERE course_permission_id = $1
           AND school_org_path = $2
           AND classification_complete = true
           AND status NOT IN ('archived', 'deleted')`,
        [course, school],
      );

  const hasClassified = schoolScope
    ? (classified as { rows: Array<{ academic_year: string }> }).rows.some((row) =>
        academicYearsMatch(row.academic_year, academicYear),
      )
    : ((classified as { rows: Array<{ c: number }> }).rows[0]?.c ?? 0) > 0;

  let courseCtx: Awaited<ReturnType<typeof resolveCoursePermissionContext>> = null;
  if (req && !schoolScope) {
    courseCtx = await resolveCoursePermissionContext(req, course);
  }

  const profile = await ensureCourseStaffAssignmentProfile({
    coursePermissionId: course,
    schoolOrgPath: school,
    school: str(courseCtx?.schoolName),
    academicYear: academicYear || str(courseCtx?.academicYear),
    timingPermissionId: str(courseCtx?.timingPermissionId),
    workflowStatus: hasClassified ? 'eligible' : 'not_started',
  });

  let updated = profile;
  if (req) {
    updated = await enrichProfileOrgContext(req, profile);
  }

  if (
    hasClassified &&
    (updated.workflow_status === 'not_started' || updated.workflow_status === 'eligible')
  ) {
    const r = await query<CourseStaffAssignmentProfileRow>(
      `UPDATE internship.course_staff_assignment_profiles
       SET workflow_status = 'eligible',
           academic_year = CASE WHEN $2 <> '' THEN $2 ELSE academic_year END,
           updated_at = NOW()
       WHERE id = $1 AND workflow_status IN ('not_started', 'eligible')
       RETURNING *`,
      [updated.id, academicYear],
    );
    updated = r.rows[0] ?? updated;
    const summary = await computeCourseHourCapSummary(course, school, courseCtx);
    await persistHourCapOnProfile(updated.id, summary);
  }

  return updated;
}

export async function appendCourseStaffAssignmentEvent(
  input: {
    profileId: string;
    action: string;
    actorUserId?: string | null;
    actorRole?: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    comment?: string;
    meta?: Record<string, unknown>;
  },
  client?: import('pg').PoolClient,
): Promise<void> {
  const q = client ? client.query.bind(client) : query;
  await q(
    `INSERT INTO internship.course_staff_assignment_events (
       profile_id, action, actor_user_id, actor_role,
       from_status, to_status, comment, meta
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [
      str(input.profileId),
      str(input.action),
      input.actorUserId ? str(input.actorUserId) : null,
      str(input.actorRole),
      input.fromStatus != null ? str(input.fromStatus) : null,
      input.toStatus != null ? str(input.toStatus) : null,
      str(input.comment),
      JSON.stringify(input.meta && typeof input.meta === 'object' ? input.meta : {}),
    ],
  );
}
