import { query } from '../db/index.js';
import { parseCoursePermissionId } from './classClassificationRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type CourseSurveyRow = {
  id: string;
  student_user_id: string;
  student_name: string;
  school_org_path: string;
  operational_class_id: string;
  course_permission_id: string;
  permission_item_id: string;
  location_registration_id: string;
  responses: unknown;
  submitted_at: string;
  class_name?: string | null;
  location_org_name?: string | null;
  location_student_name?: string | null;
  location_org_type?: string | null;
  location_province?: string | null;
  location_region?: string | null;
  location_school?: string | null;
  location_form_data?: unknown;
  class_form_data?: unknown;
};

export type CourseSurveyListFilter = {
  coursePermissionId?: string;
  locationRegistrationId?: string;
  operationalClassId?: string;
  q?: string;
};

function appendFilters(
  clauses: string[],
  params: unknown[],
  filter?: CourseSurveyListFilter,
) {
  clauses.push('cs.voided_at IS NULL');
  const coursePermissionId = str(filter?.coursePermissionId);
  if (coursePermissionId) {
    params.push(coursePermissionId);
    clauses.push(`cs.course_permission_id = $${params.length}`);
  }
  const locationRegistrationId = str(filter?.locationRegistrationId);
  if (locationRegistrationId) {
    params.push(locationRegistrationId);
    clauses.push(`cs.location_registration_id = $${params.length}::uuid`);
  }
  const operationalClassId = str(filter?.operationalClassId);
  if (operationalClassId) {
    params.push(operationalClassId);
    clauses.push(`cs.operational_class_id = $${params.length}::uuid`);
  }
  const q = str(filter?.q);
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    clauses.push(
      `(cs.student_name ILIKE $${idx} OR COALESCE(lr.student_name, '') ILIKE $${idx} OR COALESCE(lr.org_name, '') ILIKE $${idx} OR COALESCE(oc.class_name, '') ILIKE $${idx})`,
    );
  }
}

const SURVEY_SELECT = `SELECT cs.*,
       oc.class_name,
       oc.form_data AS class_form_data,
       lr.org_name AS location_org_name,
       lr.org_type AS location_org_type,
       lr.province AS location_province,
       lr.region AS location_region,
       lr.school AS location_school,
       lr.student_name AS location_student_name,
       lr.form_data AS location_form_data
     FROM internship.course_surveys cs
     LEFT JOIN internship.operational_classes oc ON oc.id = cs.operational_class_id
     LEFT JOIN internship.location_registrations lr ON lr.id = cs.location_registration_id`;

function nameFromFormData(fd: unknown): string {
  if (!fd || typeof fd !== 'object' || Array.isArray(fd)) return '';
  const o = fd as Record<string, unknown>;
  return str(o.studentName || o.fullName || o.displayName || o.name);
}

function nameFromClassifiedStudents(fd: unknown, studentUserId: string): string {
  if (!fd || typeof fd !== 'object' || Array.isArray(fd)) return '';
  const list = Array.isArray((fd as { classifiedStudents?: unknown }).classifiedStudents)
    ? ((fd as { classifiedStudents: unknown[] }).classifiedStudents)
    : [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (str(row.id) !== str(studentUserId)) continue;
    const name = str(row.fullName || row.name || row.displayName);
    if (name) return name;
  }
  return '';
}

/** تشخیص شناسه خام (UUID / userId) به‌جای نام نمایشی فارسی */
export function isRawIdentityLabel(name: string, userId?: string): boolean {
  const n = str(name);
  if (!n) return true;
  if (userId && n === str(userId)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(n)) {
    return true;
  }
  // شناسه‌های طولانی بدون حروف فارسی/فاصله
  if (n.length >= 16 && !/[\u0600-\u06FF\s]/.test(n)) return true;
  return false;
}

function locationFormData(row: CourseSurveyRow): Record<string, unknown> {
  return row.location_form_data &&
    typeof row.location_form_data === 'object' &&
    !Array.isArray(row.location_form_data)
    ? (row.location_form_data as Record<string, unknown>)
    : {};
}

function fdStr(fd: Record<string, unknown>, key: string): string {
  return str(fd[key]);
}

/** فیلدهای فیلتر مرکز از محل ثبت‌شدهٔ نظرسنجی */
export function resolveSurveyCenterFilterFields(row: CourseSurveyRow): {
  orgType: string;
  activityField: string;
  locationScope: string;
  gender: string;
  province: string;
  region: string;
  school: string;
  schoolOrgPath: string;
} {
  const fd = locationFormData(row);
  const decisionMode = fdStr(fd, 'decisionMode');
  const locationScope =
    fdStr(fd, 'workplaceLocationScope') ||
    fdStr(fd, 'locationScope') ||
    (decisionMode === 'inside_school_classify' ? 'inside_school' : '') ||
    (decisionMode === 'standard' ? 'outside_school' : '');
  const schoolOrgPath = str(row.school_org_path) || fdStr(fd, 'schoolOrgPath');
  const school =
    str(row.location_school) ||
    fdStr(fd, 'school') ||
    fdStr(fd, 'schoolName') ||
    schoolOrgPath;
  return {
    orgType: str(row.location_org_type) || fdStr(fd, 'orgType'),
    activityField: fdStr(fd, 'activityField'),
    locationScope,
    gender: fdStr(fd, 'schoolTypeGender') || fdStr(fd, 'studentGender') || fdStr(fd, 'gender'),
    province: str(row.location_province) || fdStr(fd, 'province'),
    region: str(row.location_region) || fdStr(fd, 'region'),
    school,
    schoolOrgPath,
  };
}

export function resolveSurveyStudentDisplayName(row: CourseSurveyRow): string {
  const candidates = [
    str(row.location_student_name),
    nameFromFormData(row.location_form_data),
    nameFromClassifiedStudents(row.class_form_data, row.student_user_id),
    str(row.student_name),
  ];
  for (const c of candidates) {
    if (c && !isRawIdentityLabel(c, row.student_user_id)) return c;
  }
  return candidates.find((c) => Boolean(c)) || 'هنرجو';
}

export function resolveSurveyCoursePermissionTitleFromClass(row: CourseSurveyRow): string {
  const fd =
    row.class_form_data && typeof row.class_form_data === 'object' && !Array.isArray(row.class_form_data)
      ? (row.class_form_data as Record<string, unknown>)
      : {};
  return str(fd.courseDisplayName || fd.planTitle || fd.coursePermissionTitle);
}

/** عنوان مجوز از پرونده‌های timing — برای ردیف‌هایی که form_data کلاس عنوان ندارد */
export async function loadCoursePermissionTitlesByIds(
  coursePermissionIds: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const parsed = coursePermissionIds
    .map((id) => ({ raw: str(id), parts: parseCoursePermissionId(id) }))
    .filter((x) => x.raw && x.parts);
  if (!parsed.length) return out;

  const caseIds = [...new Set(parsed.map((p) => p.parts!.timingPermissionId))];
  const r = await query<{ id: string; items: unknown }>(
    `SELECT id::text AS id, items
     FROM internship.timing_permission_cases
     WHERE id = ANY($1::uuid[])`,
    [caseIds],
  );

  for (const row of r.rows) {
    const items = Array.isArray(row.items) ? row.items : [];
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const it = item as Record<string, unknown>;
      const itemId = str(it.id);
      if (!itemId) continue;
      const key = `${str(row.id)}:${itemId}`;
      const op =
        it.operationalPlan && typeof it.operationalPlan === 'object'
          ? (it.operationalPlan as Record<string, unknown>)
          : {};
      const title = str(op.title || it.planTitle || 'مجوز دوره');
      if (title) out.set(key, title);
    }
  }
  return out;
}

export async function insertCourseSurvey(input: {
  studentUserId: string;
  studentName: string;
  schoolOrgPath: string;
  operationalClassId: string;
  coursePermissionId: string;
  permissionItemId: string;
  locationRegistrationId: string;
  responses: unknown;
}): Promise<CourseSurveyRow> {
  const r = await query<CourseSurveyRow>(
    `INSERT INTO internship.course_surveys (
       student_user_id, student_name, school_org_path, operational_class_id,
       course_permission_id, permission_item_id, location_registration_id,
       responses, submitted_at
     ) VALUES (
       $1, $2, $3, $4::uuid, $5, $6, $7::uuid,
       $8::jsonb, NOW()
     )
     RETURNING *`,
    [
      str(input.studentUserId),
      str(input.studentName),
      str(input.schoolOrgPath),
      str(input.operationalClassId),
      str(input.coursePermissionId),
      str(input.permissionItemId),
      str(input.locationRegistrationId),
      JSON.stringify(input.responses ?? []),
    ],
  );
  return r.rows[0]!;
}

export async function findCourseSurveyByStudentPermission(input: {
  studentUserId: string;
  coursePermissionId: string;
}): Promise<CourseSurveyRow | null> {
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     WHERE cs.student_user_id = $1
       AND cs.course_permission_id = $2
       AND cs.voided_at IS NULL
     LIMIT 1`,
    [str(input.studentUserId), str(input.coursePermissionId)],
  );
  return r.rows[0] ?? null;
}

export async function findCourseSurveyForStudent(
  studentUserId: string,
): Promise<CourseSurveyRow | null> {
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     WHERE cs.student_user_id = $1
       AND cs.voided_at IS NULL
     ORDER BY cs.submitted_at DESC
     LIMIT 1`,
    [str(studentUserId)],
  );
  return r.rows[0] ?? null;
}

export async function listCourseSurveysForSchool(
  schoolOrgPath: string,
  filter?: CourseSurveyListFilter,
): Promise<CourseSurveyRow[]> {
  const params: unknown[] = [str(schoolOrgPath)];
  const clauses = ['cs.school_org_path = $1'];
  appendFilters(clauses, params, filter);
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     WHERE ${clauses.join(' AND ')}
     ORDER BY cs.submitted_at DESC`,
    params,
  );
  return r.rows;
}

/** نظرسنجی‌های مدارس زیر یک پیشوند قلمرو (منطقه/استان/ستاد). پیشوند خالی = همه. */
export async function listCourseSurveysForOrgPathPrefix(
  schoolOrgPathPrefix: string,
  filter?: CourseSurveyListFilter,
): Promise<CourseSurveyRow[]> {
  const prefix = str(schoolOrgPathPrefix);
  const params: unknown[] = [];
  const clauses: string[] = [];
  if (prefix) {
    params.push(prefix);
    clauses.push(`(BTRIM(cs.school_org_path) = $1 OR BTRIM(cs.school_org_path) LIKE $1 || 'O%')`);
  }
  appendFilters(clauses, params, filter);
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     ${where}
     ORDER BY cs.submitted_at DESC`,
    params,
  );
  return r.rows;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** نظرسنجی‌های مرتبط با شناسه‌های ثبت محل (بدون فیلتر مدرسه — برای join روی workplaces لیست‌شده). */
export async function listCourseSurveysForLocationIds(
  locationRegistrationIds: string[],
): Promise<CourseSurveyRow[]> {
  const ids = Array.from(
    new Set(locationRegistrationIds.map((x) => str(x).trim()).filter((id) => UUID_REGEX.test(id))),
  );
  if (!ids.length) return [];
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     WHERE cs.location_registration_id = ANY($1::uuid[])
       AND cs.voided_at IS NULL
     ORDER BY cs.submitted_at DESC`,
    [ids],
  );
  return r.rows;
}

export async function listCourseSurveysForClassIds(
  classIds: string[],
  filter?: CourseSurveyListFilter,
): Promise<CourseSurveyRow[]> {
  const ids = classIds.map((x) => str(x)).filter(Boolean);
  if (!ids.length) return [];
  const params: unknown[] = [ids];
  const clauses = ['cs.operational_class_id = ANY($1::uuid[])'];
  appendFilters(clauses, params, filter);
  const r = await query<CourseSurveyRow>(
    `${SURVEY_SELECT}
     WHERE ${clauses.join(' AND ')}
     ORDER BY cs.submitted_at DESC`,
    params,
  );
  return r.rows;
}

export function isUniqueViolation(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === '23505',
  );
}
