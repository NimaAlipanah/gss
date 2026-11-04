import { query } from '../db/index.js';
import { isRawIdentityLabel } from './courseSurveysRepo.js';
import { formatMajorCodeWithTitle, resolveMajorDisplaysByIds } from './majorDisplay.js';
import type { ExperienceContextSnapshot } from './workplaceExperienceContext.js';
import type { WorkplaceExperienceStatus } from './workplaceExperienceStatusGuard.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function nameFromLocationFormData(fd: unknown): string {
  if (!fd || typeof fd !== 'object' || Array.isArray(fd)) return '';
  const o = fd as Record<string, unknown>;
  return str(o.studentName || o.fullName || o.displayName || o.name);
}

export type StudentLocationContext = {
  displayName: string;
  academicYear: string;
  periodType: string;
  periodTypeLabel: string;
  /** کد رشته (مثلاً سیدا) */
  major: string;
  /** عنوان رشته */
  majorTitle: string;
  /** نمایش ترکیبی عنوان / کد */
  majorLabel: string;
  grade: string;
};

function periodTypeLabelFa(raw: string): string {
  const v = str(raw).toLowerCase();
  if (v === 'summer') return 'تابستان';
  if (v === 'during_year' || v === 'during-year') return 'ضمن‌سال';
  return str(raw);
}

function contextFromLocationFormData(
  fd: unknown,
): Omit<StudentLocationContext, 'displayName' | 'majorLabel'> {
  if (!fd || typeof fd !== 'object' || Array.isArray(fd)) {
    return {
      academicYear: '',
      periodType: '',
      periodTypeLabel: '',
      major: '',
      majorTitle: '',
      grade: '',
    };
  }
  const o = fd as Record<string, unknown>;
  const periodType = str(o.periodType || o.period_type);
  const major = str(o.majorCode || o.major || o.sidaMajorId);
  const majorTitle = str(o.majorTitle || o.majorLabel || o.majorName || o.field);
  return {
    academicYear: str(o.academicYear || o.academic_year),
    periodType,
    periodTypeLabel: periodTypeLabelFa(periodType),
    major: /^\d+$/.test(major) ? major : str(o.majorCode) || major,
    majorTitle: majorTitle && majorTitle !== major ? majorTitle : '',
    grade: str(o.grade),
  };
}

/**
 * نام نمایشی هنرجو از ثبت محل (و در صورت نیاز form_data).
 * برای ردیف‌هایی که student_name = userId ذخیره شده.
 */
export async function resolveStudentDisplayNamesByUserIds(
  studentUserIds: string[],
): Promise<Map<string, string>> {
  const ctx = await resolveStudentLocationContextByUserIds(studentUserIds);
  const out = new Map<string, string>();
  for (const [id, row] of ctx) {
    if (row.displayName) out.set(id, row.displayName);
  }
  return out;
}

/** زمینهٔ ثبت محل هنرجو (نام، سال تحصیلی، نوع دوره، رشته، پایه) برای نمایش تجربه */
export async function resolveStudentLocationContextByUserIds(
  studentUserIds: string[],
): Promise<Map<string, StudentLocationContext>> {
  const ids = [...new Set(studentUserIds.map(str).filter(Boolean))];
  const out = new Map<string, StudentLocationContext>();
  if (!ids.length) return out;

  const r = await query<{
    student_user_id: string;
    student_name: string;
    form_data: unknown;
  }>(
    `SELECT DISTINCT ON (student_user_id)
       student_user_id,
       student_name,
       form_data
     FROM internship.location_registrations
     WHERE student_user_id = ANY($1::text[])
     ORDER BY student_user_id,
       CASE WHEN LOWER(BTRIM(COALESCE(status, ''))) = 'approved' THEN 0 ELSE 1 END,
       updated_at DESC NULLS LAST,
       created_at DESC NULLS LAST`,
    [ids],
  );

  for (const row of r.rows) {
    const id = str(row.student_user_id);
    if (!id) continue;
    const fromFd = contextFromLocationFormData(row.form_data);
    const candidates = [str(row.student_name), nameFromLocationFormData(row.form_data)];
    const pick = candidates.find((c) => c && !isRawIdentityLabel(c, id)) || '';
    out.set(id, {
      displayName: pick,
      academicYear: fromFd.academicYear,
      periodType: fromFd.periodType,
      periodTypeLabel: fromFd.periodTypeLabel,
      major: fromFd.major,
      majorTitle: fromFd.majorTitle,
      majorLabel: formatMajorCodeWithTitle(fromFd.major, fromFd.majorTitle) || fromFd.majorTitle || fromFd.major,
      grade: fromFd.grade,
    });
  }

  const majorIdsNeedingTitle = [...out.values()]
    .map((ctx) => ctx.major)
    .filter((id) => /^\d+$/.test(id));
  if (majorIdsNeedingTitle.length) {
    const displays = await resolveMajorDisplaysByIds(majorIdsNeedingTitle);
    for (const [id, ctx] of out) {
      if (!ctx.major || !/^\d+$/.test(ctx.major)) continue;
      const labeled = displays[ctx.major] || formatMajorCodeWithTitle(ctx.major, ctx.majorTitle);
      const titleOnly = labeled.includes(' / ')
        ? labeled.slice(0, labeled.lastIndexOf(' / ')).trim()
        : ctx.majorTitle || (labeled !== ctx.major ? labeled : '');
      out.set(id, {
        ...ctx,
        majorTitle: titleOnly || ctx.majorTitle,
        majorLabel: labeled || ctx.majorLabel || ctx.major,
      });
    }
  }

  return out;
}

export async function resolveStudentDisplayNameForUser(
  studentUserId: string,
  sessionFallback = '',
): Promise<string> {
  const id = str(studentUserId);
  const map = await resolveStudentDisplayNamesByUserIds(id ? [id] : []);
  const fromLoc = map.get(id) || '';
  if (fromLoc) return fromLoc;
  const fb = str(sessionFallback);
  if (fb && !isRawIdentityLabel(fb, id)) return fb;
  return 'هنرجو';
}

export function pickExperienceStudentDisplayName(
  storedName: string,
  studentUserId: string,
  resolvedByUserId?: Map<string, string>,
): string {
  const id = str(studentUserId);
  const stored = str(storedName);
  if (stored && !isRawIdentityLabel(stored, id)) return stored;
  const resolved = resolvedByUserId?.get(id);
  if (resolved) return resolved;
  if (stored && !isRawIdentityLabel(stored, id)) return stored;
  return 'هنرجو';
}

export type WorkplaceExperienceRow = {
  id: string;
  workplace_id: string | null;
  student_user_id: string;
  student_name: string;
  school_org_path: string;
  body: string;
  rating: number | null;
  status: string;
  rating_subject: string;
  location_scope: string | null;
  location_registration_id: string | null;
  operational_class_id: string | null;
  course_permission_id: string;
  context_snapshot: ExperienceContextSnapshot | null;
  reviewer_user_id: string;
  reviewed_at: string | null;
  withdrawn_at: string | null;
  manager_seen_at: string | null;
  created_at: string;
  updated_at: string;
  workplace_name?: string;
  workplace_province?: string;
  workplace_region?: string;
  workplace_activity_field?: string;
  workplace_org_type?: string;
  workplace_address?: string;
  workplace_phone?: string;
};

function mapRow(row: WorkplaceExperienceRow): WorkplaceExperienceRow {
  return {
    ...row,
    workplace_id: row.workplace_id || null,
    rating_subject: str(row.rating_subject) || 'workplace',
    course_permission_id: str(row.course_permission_id),
    context_snapshot:
      row.context_snapshot && typeof row.context_snapshot === 'object'
        ? row.context_snapshot
        : null,
  };
}

export function isWorkplaceExperienceUniqueViolation(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      String((err as { code?: unknown }).code) === '23505',
  );
}

export async function getExperienceById(id: string): Promise<WorkplaceExperienceRow | null> {
  const r = await query<WorkplaceExperienceRow>(
    `SELECT * FROM internship.workplace_experiences WHERE id = $1::uuid LIMIT 1`,
    [str(id)],
  );
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

export async function listApprovedExperiencesForWorkplace(
  workplaceId: string,
  limit?: number | null,
): Promise<WorkplaceExperienceRow[]> {
  const raw = limit == null ? null : Number(limit);
  const unlimited = raw == null || !Number.isFinite(raw) || raw <= 0;
  const lim = unlimited ? null : Math.min(Math.max(Math.trunc(raw), 1), 100_000);
  const params: unknown[] = [str(workplaceId)];
  let sql = `SELECT * FROM internship.workplace_experiences
     WHERE workplace_id = $1::uuid
       AND status = 'approved'
       AND rating_subject = 'workplace'
     ORDER BY reviewed_at DESC NULLS LAST, created_at DESC`;
  if (lim != null) {
    params.push(lim);
    sql += ` LIMIT $2`;
  }
  const r = await query<WorkplaceExperienceRow>(sql, params);
  return r.rows.map(mapRow);
}

export async function listMineExperiencesForWorkplace(
  workplaceId: string,
  studentUserId: string,
): Promise<WorkplaceExperienceRow[]> {
  const r = await query<WorkplaceExperienceRow>(
    `SELECT * FROM internship.workplace_experiences
     WHERE workplace_id = $1::uuid AND student_user_id = $2
       AND LOWER(BTRIM(status)) <> 'withdrawn'
     ORDER BY updated_at DESC`,
    [str(workplaceId), str(studentUserId)],
  );
  return r.rows.map(mapRow);
}

/** صف بررسی همین مرکز — در انتظار تأیید مدیر/کارشناس */
export async function listPendingExperiencesForWorkplace(
  workplaceId: string,
  limit?: number | null,
): Promise<WorkplaceExperienceRow[]> {
  const raw = limit == null ? null : Number(limit);
  const unlimited = raw == null || !Number.isFinite(raw) || raw <= 0;
  const lim = unlimited ? null : Math.min(Math.max(Math.trunc(raw), 1), 100_000);
  const params: unknown[] = [str(workplaceId)];
  let sql = `SELECT * FROM internship.workplace_experiences
     WHERE workplace_id = $1::uuid
       AND status = 'pending_review'
       AND rating_subject = 'workplace'
     ORDER BY updated_at ASC NULLS LAST, created_at ASC`;
  if (lim != null) {
    params.push(lim);
    sql += ` LIMIT $2`;
  }
  const r = await query<WorkplaceExperienceRow>(sql, params);
  return r.rows.map(mapRow);
}

export async function countApprovedForWorkplace(workplaceId: string): Promise<number> {
  const r = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM internship.workplace_experiences
     WHERE workplace_id = $1::uuid
       AND status = 'approved'
       AND rating_subject = 'workplace'`,
    [str(workplaceId)],
  );
  return Number(r.rows[0]?.c || 0);
}

export async function averageRatingForWorkplace(workplaceId: string): Promise<{
  averageRating: number | null;
  totalRatings: number;
}> {
  const r = await query<{ avg: string | null; c: string }>(
    `SELECT AVG(rating)::text AS avg, COUNT(*)::text AS c
     FROM internship.workplace_experiences
     WHERE workplace_id = $1::uuid
       AND status = 'approved'
       AND rating_subject = 'workplace'
       AND rating IS NOT NULL`,
    [str(workplaceId)],
  );
  const total = Number(r.rows[0]?.c || 0);
  if (!total) return { averageRating: null, totalRatings: 0 };
  const avg = Number(r.rows[0]?.avg);
  return {
    averageRating: Number.isFinite(avg) ? Math.round(avg * 10) / 10 : null,
    totalRatings: total,
  };
}

/** آمار امتیاز/تجربهٔ تأییدشده برای چند مرکز در یک کوئری (جلوگیری از N+1 در لیست بانک). */
export async function experienceStatsForWorkplaces(
  workplaceIds: string[],
): Promise<
  Map<
    string,
    {
      averageRating: number | null;
      totalRatings: number;
      approvedCount: number;
    }
  >
> {
  const ids = Array.from(
    new Set((workplaceIds || []).map((id) => str(id)).filter(Boolean)),
  );
  const out = new Map<
    string,
    { averageRating: number | null; totalRatings: number; approvedCount: number }
  >();
  if (!ids.length) return out;

  const r = await query<{
    workplace_id: string;
    approved_count: string;
    rated_count: string;
    avg_rating: string | null;
  }>(
    `SELECT workplace_id::text AS workplace_id,
            COUNT(*) FILTER (
              WHERE status = 'approved' AND rating_subject = 'workplace'
            )::text AS approved_count,
            COUNT(*) FILTER (
              WHERE status = 'approved'
                AND rating_subject = 'workplace'
                AND rating IS NOT NULL
            )::text AS rated_count,
            AVG(rating) FILTER (
              WHERE status = 'approved'
                AND rating_subject = 'workplace'
                AND rating IS NOT NULL
            )::text AS avg_rating
     FROM internship.workplace_experiences
     WHERE workplace_id = ANY($1::uuid[])
     GROUP BY workplace_id`,
    [ids],
  );

  for (const id of ids) {
    out.set(id, { averageRating: null, totalRatings: 0, approvedCount: 0 });
  }
  for (const row of r.rows) {
    const approvedCount = Number(row.approved_count || 0);
    const totalRatings = Number(row.rated_count || 0);
    const avg = row.avg_rating != null ? Number(row.avg_rating) : NaN;
    out.set(str(row.workplace_id), {
      approvedCount,
      totalRatings,
      averageRating:
        totalRatings > 0 && Number.isFinite(avg) ? Math.round(avg * 10) / 10 : null,
    });
  }
  return out;
}

export async function insertExperience(input: {
  workplaceId: string | null;
  studentUserId: string;
  studentName: string;
  schoolOrgPath: string;
  body: string;
  rating: number | null;
  status: 'draft' | 'pending_review' | 'submitted';
  ratingSubject: 'workplace' | 'course';
  locationScope: string | null;
  locationRegistrationId: string | null;
  operationalClassId: string | null;
  coursePermissionId: string;
  contextSnapshot: ExperienceContextSnapshot;
}): Promise<WorkplaceExperienceRow> {
  const r = await query<WorkplaceExperienceRow>(
    `INSERT INTO internship.workplace_experiences (
       workplace_id, student_user_id, student_name, school_org_path,
       body, rating, status, rating_subject, location_scope,
       location_registration_id, operational_class_id, course_permission_id,
       context_snapshot
     ) VALUES (
       $1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, $10::uuid, $11::uuid, $12, $13::jsonb
     ) RETURNING *`,
    [
      input.workplaceId ? str(input.workplaceId) : null,
      str(input.studentUserId),
      str(input.studentName),
      str(input.schoolOrgPath),
      str(input.body),
      input.rating,
      input.status,
      input.ratingSubject,
      input.locationScope,
      input.locationRegistrationId,
      input.operationalClassId,
      str(input.coursePermissionId),
      JSON.stringify(input.contextSnapshot),
    ],
  );
  return mapRow(r.rows[0]!);
}

export async function updateDraftExperience(input: {
  id: string;
  body: string;
  rating: number | null;
  status: 'draft' | 'pending_review' | 'submitted';
  locationScope: string | null;
  locationRegistrationId: string | null;
  operationalClassId: string | null;
  coursePermissionId: string;
  contextSnapshot: ExperienceContextSnapshot;
}): Promise<WorkplaceExperienceRow | null> {
  const r = await query<WorkplaceExperienceRow>(
    `UPDATE internship.workplace_experiences
     SET body = $2,
         rating = $3,
         status = $4,
         location_scope = $5,
         location_registration_id = $6::uuid,
         operational_class_id = $7::uuid,
         course_permission_id = $8,
         context_snapshot = $9::jsonb,
         updated_at = NOW()
     WHERE id = $1::uuid AND status = 'draft'
     RETURNING *`,
    [
      str(input.id),
      str(input.body),
      input.rating,
      input.status,
      input.locationScope,
      input.locationRegistrationId,
      input.operationalClassId,
      str(input.coursePermissionId),
      JSON.stringify(input.contextSnapshot),
    ],
  );
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

/** تجربه‌های خود هنرجو — بدون ردیف دیگران */
export async function listExperiencesForStudent(
  studentUserId: string,
): Promise<WorkplaceExperienceRow[]> {
  const r = await query<WorkplaceExperienceRow>(
    `SELECT e.*,
            w.name AS workplace_name,
            w.province AS workplace_province,
            w.region AS workplace_region,
            w.activity_field AS workplace_activity_field,
            w.org_type AS workplace_org_type,
            w.address AS workplace_address,
            w.phone AS workplace_phone
     FROM internship.workplace_experiences e
     LEFT JOIN internship.internship_workplaces w ON w.id = e.workplace_id
     WHERE e.student_user_id = $1
       AND LOWER(BTRIM(e.status)) NOT IN ('cancelled', 'withdrawn')
     ORDER BY e.updated_at DESC NULLS LAST, e.created_at DESC
     LIMIT 50`,
    [str(studentUserId)],
  );
  return r.rows.map(mapRow);
}

/** تجربهٔ فعال هنرجو برای همان ثبت محل؛ پیش‌نویس اول */
export async function findActiveLocationExperience(input: {
  studentUserId: string;
  locationRegistrationId: string;
  ratingSubject: 'workplace' | 'course';
  activeStatuses: readonly string[];
}): Promise<WorkplaceExperienceRow | null> {
  const r = await query<WorkplaceExperienceRow>(
    `SELECT * FROM internship.workplace_experiences
     WHERE student_user_id = $1
       AND location_registration_id = $2::uuid
       AND rating_subject = $3
       AND status = ANY($4::text[])
     ORDER BY CASE WHEN status = 'draft' THEN 0 ELSE 1 END, updated_at DESC
     LIMIT 1`,
    [
      str(input.studentUserId),
      str(input.locationRegistrationId),
      input.ratingSubject,
      [...input.activeStatuses],
    ],
  );
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

/**
 * وقتی مرکزِ همان ثبت محل در بانک ساخته شد، تجربه‌های بی‌مرکز به آن وصل می‌شوند
 * تا تأییدشده‌ها روی صفحهٔ مرکز و در میانگین بیایند. زمان‌های هنرجو و مدیر دست نمی‌خورند.
 * $1 = location_registration_id، $2 = workplace_id
 */
export const LINK_LOCATION_EXPERIENCES_TO_WORKPLACE_SQL = `UPDATE internship.workplace_experiences e
     SET workplace_id = $2::uuid
     WHERE e.location_registration_id = $1::uuid
       AND e.rating_subject = 'workplace'
       AND e.workplace_id IS NULL
       AND LOWER(BTRIM(e.status)) <> 'withdrawn'
       AND EXISTS (
         SELECT 1 FROM internship.internship_workplaces w
         WHERE w.id = $2::uuid AND w.source_registration_id = $1::uuid
       )
       AND (
         e.status NOT IN ('draft', 'pending_review', 'approved')
         OR NOT EXISTS (
           SELECT 1 FROM internship.workplace_experiences x
           WHERE x.student_user_id = e.student_user_id
             AND x.workplace_id = $2::uuid
             AND x.status IN ('draft', 'pending_review', 'approved')
         )
       )`;

export async function linkLocationExperiencesToWorkplace(
  registrationId: string,
  workplaceId: string,
): Promise<number> {
  const regId = str(registrationId);
  const wpId = str(workplaceId);
  if (!regId || !wpId) return 0;
  const r = await query(LINK_LOCATION_EXPERIENCES_TO_WORKPLACE_SQL, [regId, wpId]);
  return r.rowCount ?? 0;
}

/** خطای اتصال نباید ساخت مرکز در بانک را خراب کند. */
export async function linkExperiencesToBankWorkplace(
  registrationId: string,
  workplaceId: string,
): Promise<void> {
  try {
    await linkLocationExperiencesToWorkplace(registrationId, workplaceId);
  } catch (err) {
    console.error('[internship] link experiences to bank workplace failed:', err);
  }
}

export async function applyExperienceDecision(input: {
  id: string;
  status: 'approved' | 'rejected';
  reviewerUserId: string;
}): Promise<WorkplaceExperienceRow | null> {
  const allowedFrom =
    input.status === 'approved'
      ? ['pending_review']
      : ['pending_review', 'approved'];
  const r = await query<WorkplaceExperienceRow>(
    `UPDATE internship.workplace_experiences
     SET status = $2,
         reviewer_user_id = $3,
         reviewed_at = NOW()
     WHERE id = $1::uuid
       AND rating_subject = 'workplace'
       AND LOWER(BTRIM(status)) = ANY($4::text[])
     RETURNING *`,
    [str(input.id), input.status, str(input.reviewerUserId), allowedFrom],
  );
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

export async function markWorkplaceExperiencesManagerSeen(ids: string[]): Promise<number> {
  const clean = [...new Set(ids.map(str).filter(Boolean))];
  if (!clean.length) return 0;
  const r = await query(
    `UPDATE internship.workplace_experiences
     SET manager_seen_at = NOW()
     WHERE id = ANY($1::uuid[])
       AND manager_seen_at IS NULL
       AND LOWER(BTRIM(status)) IN ('pending_review', 'submitted')`,
    [clean],
  );
  return r.rowCount ?? 0;
}

export async function withdrawOwnExperience(input: {
  id: string;
  studentUserId: string;
  until: 'before_manager_seen' | 'before_review_decision';
}): Promise<WorkplaceExperienceRow | null> {
  const r = await query<WorkplaceExperienceRow>(
    `UPDATE internship.workplace_experiences
     SET status = 'withdrawn',
         withdrawn_at = NOW(),
         updated_at = NOW()
     WHERE id = $1::uuid
       AND student_user_id = $2
       AND LOWER(BTRIM(status)) IN ('draft', 'pending_review', 'submitted')
       AND (
         LOWER(BTRIM(status)) = 'draft'
         OR (
           LOWER(BTRIM(status)) = 'pending_review'
           AND ($3 = 'before_review_decision' OR manager_seen_at IS NULL)
         )
         OR (
           LOWER(BTRIM(status)) = 'submitted'
           AND manager_seen_at IS NULL
         )
       )
     RETURNING *`,
    [str(input.id), str(input.studentUserId), input.until],
  );
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

type QueueScopeOpts = {
  schoolOrgPathExact?: string;
  schoolOrgPathPrefix?: string;
  limit?: number;
};

function appendQueueScopeClauses(
  clauses: string[],
  params: unknown[],
  startIndex: number,
  opts: QueueScopeOpts,
): number {
  let i = startIndex;
  if (opts.schoolOrgPathExact) {
    clauses.push(`BTRIM(e.school_org_path) = $${i++}`);
    params.push(str(opts.schoolOrgPathExact));
  } else if (opts.schoolOrgPathPrefix) {
    clauses.push(
      `(BTRIM(e.school_org_path) = $${i} OR BTRIM(e.school_org_path) LIKE $${i} || 'O%')`,
    );
    params.push(str(opts.schoolOrgPathPrefix));
    i += 1;
  }
  return i;
}

export async function listPendingQueue(opts: QueueScopeOpts): Promise<WorkplaceExperienceRow[]> {
  const rawLimit = opts.limit == null ? null : Number(opts.limit);
  const unlimited = rawLimit == null || !Number.isFinite(rawLimit) || rawLimit <= 0;
  const lim = unlimited ? null : Math.min(Math.max(Math.trunc(rawLimit), 1), 100_000);
  const clauses = [`e.status = 'pending_review'`, `e.rating_subject = 'workplace'`];
  const params: unknown[] = [];
  appendQueueScopeClauses(clauses, params, 1, opts);
  let sql = `SELECT e.*,
            w.name AS workplace_name,
            w.province AS workplace_province,
            w.region AS workplace_region,
            w.activity_field AS workplace_activity_field,
            w.org_type AS workplace_org_type,
            w.address AS workplace_address,
            w.phone AS workplace_phone
     FROM internship.workplace_experiences e
     LEFT JOIN internship.internship_workplaces w ON w.id = e.workplace_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY e.updated_at ASC NULLS LAST, e.created_at ASC`;
  if (lim != null) {
    params.push(lim);
    sql += ` LIMIT $${params.length}`;
  }
  const r = await query<WorkplaceExperienceRow>(sql, params);
  return r.rows.map(mapRow);
}

/** صادره: موارد تأیید یا رد شده در قلمرو */
export async function listDecidedQueue(opts: QueueScopeOpts): Promise<WorkplaceExperienceRow[]> {
  const rawLimit = opts.limit == null ? null : Number(opts.limit);
  const unlimited = rawLimit == null || !Number.isFinite(rawLimit) || rawLimit <= 0;
  const lim = unlimited ? null : Math.min(Math.max(Math.trunc(rawLimit), 1), 100_000);
  const clauses = [`e.status IN ('approved', 'rejected')`, `e.rating_subject = 'workplace'`];
  const params: unknown[] = [];
  appendQueueScopeClauses(clauses, params, 1, opts);
  let sql = `SELECT e.*,
            w.name AS workplace_name,
            w.province AS workplace_province,
            w.region AS workplace_region,
            w.activity_field AS workplace_activity_field,
            w.org_type AS workplace_org_type,
            w.address AS workplace_address,
            w.phone AS workplace_phone
     FROM internship.workplace_experiences e
     LEFT JOIN internship.internship_workplaces w ON w.id = e.workplace_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY e.reviewed_at DESC NULLS LAST, e.created_at DESC`;
  if (lim != null) {
    params.push(lim);
    sql += ` LIMIT $${params.length}`;
  }
  const r = await query<WorkplaceExperienceRow>(sql, params);
  return r.rows.map(mapRow);
}

const REVIEW_STATUSES = ['pending_review', 'submitted', 'approved', 'rejected'] as const;

export type ExperienceReviewListOpts = {
  schoolOrgPathExact?: string;
  schoolOrgPathPrefix?: string;
  locationScope?: 'inside_school' | 'outside_school';
  status?: (typeof REVIEW_STATUSES)[number];
  q?: string;
  limit?: number;
  offset?: number;
};

export type ExperienceReviewPage = {
  rows: WorkplaceExperienceRow[];
  total: number;
  limit: number;
  offset: number;
};

export function experienceReviewPageBounds(limit: unknown, offset: unknown): { limit: number; offset: number } {
  const lim = Math.min(Math.max(Math.trunc(Number(limit) || 20), 1), 100);
  const off = Math.max(0, Math.trunc(Number(offset) || 0));
  return { limit: lim, offset: off };
}

function likeContains(raw: string): string {
  return `%${raw.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

/** جستجوی پنل مشاهده — بدون متن تجربه (متن فقط بعد از POST /seen دیده می‌شود). */
export function experienceReviewSearchPredicateSql(paramIndex: number): string {
  return `(e.student_name ILIKE $${paramIndex} ESCAPE '\\'
        OR COALESCE(w.name, '') ILIKE $${paramIndex} ESCAPE '\\'
        OR COALESCE(e.context_snapshot->>'schoolName', '') ILIKE $${paramIndex} ESCAPE '\\'
        OR COALESCE(e.context_snapshot->>'className', '') ILIKE $${paramIndex} ESCAPE '\\'
        OR COALESCE(e.context_snapshot->>'majorLabel', '') ILIKE $${paramIndex} ESCAPE '\\')`;
}

function experienceReviewWhere(opts: ExperienceReviewListOpts): { clauses: string[]; params: unknown[] } {
  const clauses = [`e.status = ANY($1::text[])`];
  const params: unknown[] = [opts.status ? [opts.status] : [...REVIEW_STATUSES]];
  let i = 2;
  if (opts.schoolOrgPathExact) {
    clauses.push(`BTRIM(e.school_org_path) = $${i++}`);
    params.push(str(opts.schoolOrgPathExact));
  } else if (opts.schoolOrgPathPrefix) {
    clauses.push(
      `(BTRIM(e.school_org_path) = $${i} OR BTRIM(e.school_org_path) LIKE $${i} || 'O%')`,
    );
    params.push(str(opts.schoolOrgPathPrefix));
    i += 1;
  }
  if (opts.locationScope === 'inside_school' || opts.locationScope === 'outside_school') {
    clauses.push(`e.location_scope = $${i++}`);
    params.push(opts.locationScope);
  }
  const q = str(opts.q).slice(0, 80);
  if (q) {
    clauses.push(experienceReviewSearchPredicateSql(i));
    params.push(likeContains(q));
  }
  return { clauses, params };
}

const EXPERIENCE_REVIEW_FROM = `internship.workplace_experiences e
     LEFT JOIN internship.internship_workplaces w ON w.id = e.workplace_id`;

/** پنل مشاهده — پیش‌نویس نمی‌آید. مسیر سازمانی را صداکننده از نشست می‌گذارد. */
export async function listExperienceReview(opts: ExperienceReviewListOpts): Promise<ExperienceReviewPage> {
  const bounds = experienceReviewPageBounds(opts.limit, opts.offset);
  const { clauses, params } = experienceReviewWhere(opts);
  const where = clauses.join(' AND ');
  const count = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM ${EXPERIENCE_REVIEW_FROM}
     WHERE ${where}`,
    params,
  );
  const listParams = [...params, bounds.limit, bounds.offset];
  const limitParam = params.length + 1;
  const offsetParam = params.length + 2;
  const r = await query<WorkplaceExperienceRow>(
    `SELECT e.*,
            w.name AS workplace_name,
            w.province AS workplace_province,
            w.region AS workplace_region,
            w.activity_field AS workplace_activity_field,
            w.org_type AS workplace_org_type,
            w.address AS workplace_address,
            w.phone AS workplace_phone
     FROM ${EXPERIENCE_REVIEW_FROM}
     WHERE ${where}
     ORDER BY e.updated_at DESC NULLS LAST, e.created_at DESC
     LIMIT $${limitParam} OFFSET $${offsetParam}`,
    listParams,
  );
  return {
    rows: r.rows.map(mapRow),
    total: Number(count.rows[0]?.total) || 0,
    limit: bounds.limit,
    offset: bounds.offset,
  };
}

export type { WorkplaceExperienceStatus };
