import { query } from '../db/index.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type DailyReportStatus = 'draft' | 'published';

export type DailyReportAuthorRole = 'school_manager' | 'internal_mentor' | 'workshop_expert';

export type DailyReportRow = {
  id: string;
  student_user_id: string;
  student_name: string;
  school_org_path: string;
  operational_class_id: string;
  course_permission_id: string;
  report_date: string;
  title: string;
  body: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  class_name?: string | null;
  comment_count?: number | string | null;
};

export type DailyReportCommentRow = {
  id: string;
  report_id: string;
  author_user_id: string;
  author_role: string;
  author_name: string;
  body: string;
  created_at: string;
};

function normalizeReportStatus(value: unknown): DailyReportStatus {
  return str(value).toLowerCase() === 'draft' ? 'draft' : 'published';
}

export async function insertDailyReport(input: {
  studentUserId: string;
  studentName: string;
  schoolOrgPath: string;
  operationalClassId: string;
  coursePermissionId: string;
  reportDate: string;
  title: string;
  body: string;
  status: DailyReportStatus;
  createdBy: string;
}): Promise<DailyReportRow> {
  const status = normalizeReportStatus(input.status);
  const r = await query<DailyReportRow>(
    `INSERT INTO internship.daily_reports (
       student_user_id, student_name, school_org_path, operational_class_id,
       course_permission_id, report_date, title, body, status, created_by
     ) VALUES (
       $1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, $10
     )
     RETURNING *`,
    [
      str(input.studentUserId),
      str(input.studentName),
      str(input.schoolOrgPath),
      str(input.operationalClassId),
      str(input.coursePermissionId),
      str(input.reportDate),
      str(input.title),
      str(input.body),
      status,
      str(input.createdBy),
    ],
  );
  return r.rows[0]!;
}

export async function updateDailyReportContent(input: {
  id: string;
  title: string;
  body: string;
  reportDate: string;
  status: DailyReportStatus;
  coursePermissionId?: string;
}): Promise<DailyReportRow | null> {
  const status = normalizeReportStatus(input.status);
  const r = await query<DailyReportRow>(
    `UPDATE internship.daily_reports
     SET title = $2,
         body = $3,
         report_date = $4,
         status = $5,
         course_permission_id = COALESCE(NULLIF($6, ''), course_permission_id),
         updated_at = NOW()
     WHERE id = $1::uuid
     RETURNING *`,
    [
      str(input.id),
      str(input.title),
      str(input.body),
      str(input.reportDate),
      status,
      str(input.coursePermissionId),
    ],
  );
  return r.rows[0] ?? null;
}

export async function findDailyReportByStudentDateClass(input: {
  studentUserId: string;
  reportDate: string;
  operationalClassId: string;
}): Promise<DailyReportRow | null> {
  const r = await query<DailyReportRow>(
    `SELECT *
     FROM internship.daily_reports
     WHERE student_user_id = $1
       AND report_date = $2
       AND operational_class_id = $3::uuid
       AND LOWER(BTRIM(status)) <> 'voided'
     LIMIT 1`,
    [str(input.studentUserId), str(input.reportDate), str(input.operationalClassId)],
  );
  return r.rows[0] ?? null;
}

export async function getDailyReportById(id: string): Promise<DailyReportRow | null> {
  const r = await query<DailyReportRow>(
    `SELECT dr.*, oc.class_name
     FROM internship.daily_reports dr
     LEFT JOIN internship.operational_classes oc ON oc.id = dr.operational_class_id
     WHERE dr.id = $1::uuid`,
    [str(id)],
  );
  return r.rows[0] ?? null;
}

export async function listDailyReportsForStudent(studentUserId: string): Promise<DailyReportRow[]> {
  const r = await query<DailyReportRow>(
    `SELECT dr.*, oc.class_name,
            (SELECT COUNT(*)::int FROM internship.daily_report_comments c WHERE c.report_id = dr.id) AS comment_count
     FROM internship.daily_reports dr
     LEFT JOIN internship.operational_classes oc ON oc.id = dr.operational_class_id
     WHERE dr.student_user_id = $1
       AND LOWER(BTRIM(dr.status)) <> 'voided'
     ORDER BY dr.report_date DESC, dr.created_at DESC`,
    [str(studentUserId)],
  );
  return r.rows;
}

/** فقط منتشرشده — پیش‌نویس برای مدیر/ناظر/کارشناس دیده نمی‌شود */
export async function listDailyReportsForSchool(schoolOrgPath: string): Promise<DailyReportRow[]> {
  const r = await query<DailyReportRow>(
    `SELECT dr.*, oc.class_name,
            (SELECT COUNT(*)::int FROM internship.daily_report_comments c WHERE c.report_id = dr.id) AS comment_count
     FROM internship.daily_reports dr
     LEFT JOIN internship.operational_classes oc ON oc.id = dr.operational_class_id
     WHERE dr.school_org_path = $1
       AND LOWER(BTRIM(dr.status)) = 'published'
     ORDER BY dr.report_date DESC, dr.created_at DESC`,
    [str(schoolOrgPath)],
  );
  return r.rows;
}

/** منتشرشده در مدارس زیر پیشوند قلمرو (منطقه/استان/ستاد). پیشوند خالی = همه. */
export async function listDailyReportsForOrgPathPrefix(
  schoolOrgPathPrefix: string,
): Promise<DailyReportRow[]> {
  const prefix = str(schoolOrgPathPrefix);
  const params: unknown[] = [];
  const clauses = [`LOWER(BTRIM(dr.status)) = 'published'`];
  if (prefix) {
    params.push(prefix);
    clauses.push(
      `(BTRIM(dr.school_org_path) = $1 OR BTRIM(dr.school_org_path) LIKE $1 || 'O%')`,
    );
  }
  const r = await query<DailyReportRow>(
    `SELECT dr.*, oc.class_name,
            (SELECT COUNT(*)::int FROM internship.daily_report_comments c WHERE c.report_id = dr.id) AS comment_count
     FROM internship.daily_reports dr
     LEFT JOIN internship.operational_classes oc ON oc.id = dr.operational_class_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY dr.report_date DESC, dr.created_at DESC`,
    params,
  );
  return r.rows;
}

export async function listDailyReportsForClassIds(classIds: string[]): Promise<DailyReportRow[]> {
  const ids = classIds.map((x) => str(x)).filter(Boolean);
  if (!ids.length) return [];
  const r = await query<DailyReportRow>(
    `SELECT dr.*, oc.class_name,
            (SELECT COUNT(*)::int FROM internship.daily_report_comments c WHERE c.report_id = dr.id) AS comment_count
     FROM internship.daily_reports dr
     LEFT JOIN internship.operational_classes oc ON oc.id = dr.operational_class_id
     WHERE dr.operational_class_id = ANY($1::uuid[])
       AND LOWER(BTRIM(dr.status)) = 'published'
     ORDER BY dr.report_date DESC, dr.created_at DESC`,
    [ids],
  );
  return r.rows;
}

export async function listCommentsForReport(reportId: string): Promise<DailyReportCommentRow[]> {
  const r = await query<DailyReportCommentRow>(
    `SELECT * FROM internship.daily_report_comments
     WHERE report_id = $1::uuid
     ORDER BY created_at ASC`,
    [str(reportId)],
  );
  return r.rows;
}

export async function appendDailyReportComment(input: {
  reportId: string;
  authorUserId: string;
  authorRole: DailyReportAuthorRole;
  authorName: string;
  body: string;
}): Promise<DailyReportCommentRow> {
  const r = await query<DailyReportCommentRow>(
    `INSERT INTO internship.daily_report_comments (
       report_id, author_user_id, author_role, author_name, body
     ) VALUES ($1::uuid, $2, $3, $4, $5)
     RETURNING *`,
    [
      str(input.reportId),
      str(input.authorUserId),
      str(input.authorRole),
      str(input.authorName),
      str(input.body),
    ],
  );
  return r.rows[0]!;
}

export type DailyReportsAnalyticsSummary = {
  totalReports: number;
  distinctStudents: number;
  distinctSchools: number;
  commentsCount: number;
  recentReports: Array<{
    id: string;
    studentName: string;
    reportDate: string;
    title: string;
    schoolOrgPath: string;
  }>;
};

export async function summarizeDailyReports(opts: {
  schoolOrgPathPrefix?: string;
  limitRecent?: number;
}): Promise<DailyReportsAnalyticsSummary> {
  const prefix = str(opts.schoolOrgPathPrefix);
  const limit = Math.max(1, Math.min(50, opts.limitRecent ?? 10));
  const whereParts = [`LOWER(BTRIM(status)) = 'published'`];
  const params: unknown[] = [];
  if (prefix) {
    params.push(prefix);
    whereParts.push(`school_org_path ILIKE $${params.length} || '%'`);
  }
  const where = `WHERE ${whereParts.join(' AND ')}`;

  const counts = await query<{
    total_reports: number;
    distinct_students: number;
    distinct_schools: number;
  }>(
    `SELECT
       COUNT(*)::int AS total_reports,
       COUNT(DISTINCT student_user_id)::int AS distinct_students,
       COUNT(DISTINCT school_org_path)::int AS distinct_schools
     FROM internship.daily_reports
     ${where}`,
    params,
  );

  const commentWhere = prefix
    ? `WHERE LOWER(BTRIM(dr.status)) = 'published' AND dr.school_org_path ILIKE $1 || '%'`
    : `WHERE LOWER(BTRIM(dr.status)) = 'published'`;
  const comments = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.daily_report_comments c
     INNER JOIN internship.daily_reports dr ON dr.id = c.report_id
     ${commentWhere}`,
    params,
  );

  const recentParams = prefix ? [prefix, limit] : [limit];
  const recent = await query<{
    id: string;
    student_name: string;
    report_date: string;
    title: string;
    school_org_path: string;
  }>(
    `SELECT id, student_name, report_date, title, school_org_path
     FROM internship.daily_reports
     WHERE LOWER(BTRIM(status)) = 'published'
       ${prefix ? `AND school_org_path ILIKE $1 || '%'` : ''}
     ORDER BY created_at DESC
     LIMIT $${prefix ? 2 : 1}`,
    recentParams,
  );

  const row = counts.rows[0];
  return {
    totalReports: row?.total_reports ?? 0,
    distinctStudents: row?.distinct_students ?? 0,
    distinctSchools: row?.distinct_schools ?? 0,
    commentsCount: comments.rows[0]?.c ?? 0,
    recentReports: recent.rows.map((r) => ({
      id: r.id,
      studentName: r.student_name,
      reportDate: r.report_date,
      title: r.title,
      schoolOrgPath: r.school_org_path,
    })),
  };
}

export function isUniqueViolation(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === '23505',
  );
}

export function isDailyReportDraft(row: { status?: string } | null | undefined): boolean {
  return normalizeReportStatus(row?.status) === 'draft';
}

export function isDailyReportPublished(row: { status?: string } | null | undefined): boolean {
  return normalizeReportStatus(row?.status) === 'published';
}
