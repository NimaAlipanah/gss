import type { PoolClient } from 'pg';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import { refreshProfileProgressCounts } from './classGradeRepo.js';
import type { GuestStudentRemovalFacts } from './guestStudentRemovalImpact.js';
import { normalizeOrgPath } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type GuestStudentRemovalScope = {
  studentUserId: string;
  hostSchoolOrgPath: string;
  academicYear: string;
};

/**
 * فقط دادهٔ همین هنرستان میزبان در سال عضویت.
 * سال خالی روی کلاس قدیمی میزبان هم در همین محدوده است؛ هنرستان مبدأ و سال دیگر دست نمی‌خورند.
 * $1 هنرجو، $2 مسیر میزبان، $3 سال تحصیلی.
 */
const HOST_CLASS_SCOPE_SQL = `
  BTRIM(oc.school_org_path) = $2
  AND oc.status NOT IN ('archived', 'deleted')
  AND (BTRIM(oc.academic_year) = '' OR BTRIM(oc.academic_year) = $3)
`;

/** گزارش/نظرسنجی/تجربه: مدرسهٔ میزبان، مگر کلاسِ وصل‌شده مال سال دیگری باشد. */
function hostArtifactScopeSql(table: 'internship.daily_reports' | 'internship.course_surveys' | 'internship.workplace_experiences'): string {
  return `
  BTRIM(${table}.school_org_path) = $2
  AND NOT EXISTS (
    SELECT 1
    FROM internship.operational_classes oc
    WHERE oc.id = ${table}.operational_class_id
      AND BTRIM(oc.academic_year) <> ''
      AND BTRIM(oc.academic_year) <> $3
  )
`;
}

function scopeArgs(scope: GuestStudentRemovalScope): [string, string, string] {
  return [
    str(scope.studentUserId),
    normalizeOrgPath(scope.hostSchoolOrgPath),
    str(scope.academicYear),
  ];
}

export type GuestStudentCascadeSummary = {
  locationId: string | null;
  locationFromStatus: string | null;
  classId: string | null;
  className: string | null;
  dailyReportsVoided: number;
  surveysVoided: number;
  workplaceVoided: number;
};

const EMPTY_SUMMARY: GuestStudentCascadeSummary = {
  locationId: null,
  locationFromStatus: null,
  classId: null,
  className: null,
  dailyReportsVoided: 0,
  surveysVoided: 0,
  workplaceVoided: 0,
};

export async function loadGuestStudentRemovalFacts(
  scope: GuestStudentRemovalScope,
  client: PoolClient,
): Promise<GuestStudentRemovalFacts> {
  const args = scopeArgs(scope);
  const location = await client.query<{ status: string }>(
    `SELECT status
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'
     ORDER BY updated_at DESC
     LIMIT 1`,
    [args[0]],
  );
  const klass = await client.query<{
    class_id: string;
    class_name: string;
    grade_status: string | null;
  }>(
    `SELECT oc.id::text AS class_id,
            oc.class_name,
            gp.workflow_status AS grade_status
     FROM internship.operational_class_students s
     INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
     LEFT JOIN internship.class_grade_profiles gp ON gp.operational_class_id = oc.id
     WHERE s.student_user_id = $1
       AND s.status = 'active'
       AND ${HOST_CLASS_SCOPE_SQL}
     ORDER BY oc.class_name, oc.id`,
    args,
  );
  const cert = await client.query<{ ok: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM internship.student_internship_certificates c
       INNER JOIN internship.operational_classes oc ON oc.id = c.operational_class_id
       WHERE c.student_user_id = $1
         AND c.status = 'issued'
         AND BTRIM(oc.school_org_path) = $2
         AND (BTRIM(oc.academic_year) = '' OR BTRIM(oc.academic_year) = $3)
     ) AS ok`,
    args,
  );
  const reports = await client.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.daily_reports
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) <> 'voided'
       AND ${hostArtifactScopeSql('internship.daily_reports')}`,
    args,
  );
  const surveys = await client.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.course_surveys
     WHERE student_user_id = $1
       AND voided_at IS NULL
       AND ${hostArtifactScopeSql('internship.course_surveys')}`,
    args,
  );
  const workplace = await client.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.workplace_experiences
     WHERE student_user_id = $1
       AND status NOT IN ('cancelled', 'rejected')
       AND ${hostArtifactScopeSql('internship.workplace_experiences')}`,
    args,
  );

  const names = klass.rows
    .map((row) => str(row.class_name) || 'کلاس‌بندی‌شده')
    .filter((name, index, all) => all.indexOf(name) === index);
  return {
    membershipStatus: 'active',
    locationStatus: location.rows[0]?.status ? str(location.rows[0].status) : null,
    className: names.length ? names.join('، ') : null,
    gradesFinalized: klass.rows.some((row) => isClassGradeFinalLocked(str(row.grade_status))),
    certificateIssued: cert.rows[0]?.ok === true,
    dailyReportCount: reports.rows[0]?.c ?? 0,
    surveyCount: surveys.rows[0]?.c ?? 0,
    workplaceCount: workplace.rows[0]?.c ?? 0,
  };
}

/**
 * باطل‌سازی نرم — هیچ ردیفی DELETE نمی‌شود.
 * فلو ثبت محل قطع نمی‌شود تا تایم‌لاین بماند؛ وضعیت دامنه cancelled می‌شود.
 */
export async function applyGuestStudentRemovalCascade(
  client: PoolClient,
  input: GuestStudentRemovalScope & {
    actorUserId: string;
    reason: string;
  },
): Promise<GuestStudentCascadeSummary> {
  const args = scopeArgs(input);
  const sid = args[0];
  const actor = str(input.actorUserId);
  const reason = str(input.reason);
  const summary = { ...EMPTY_SUMMARY };
  const facts = await loadGuestStudentRemovalFacts(input, client);
  if (facts.gradesFinalized || facts.certificateIssued) {
    throw new Error('GUEST_STUDENT_REMOVAL_LOCKED');
  }

  const loc = await client.query<{ id: string; status: string }>(
    `SELECT id::text AS id, status
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'
     ORDER BY updated_at DESC
     LIMIT 1
     FOR UPDATE`,
    [sid],
  );
  const locRow = loc.rows[0];
  if (locRow) {
    summary.locationId = locRow.id;
    summary.locationFromStatus = str(locRow.status);
    await client.query(
      `UPDATE internship.location_registrations
       SET status = 'cancelled',
           form_data = COALESCE(form_data, '{}'::jsonb) || jsonb_build_object(
             'cancelledByGuestEnd', true,
             'cancelledAt', NOW(),
             'cancelledReason', $2::text
           ),
           updated_at = NOW()
       WHERE id = $1::uuid AND LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'`,
      [locRow.id, reason],
    );
    await client.query(
      `INSERT INTO internship.location_registration_events (
         registration_id, action, actor_user_id, actor_role, from_status, to_status, comment, meta
       ) VALUES ($1::uuid, 'cancelled_by_guest_end', $2, 'manager', $3, 'cancelled', $4, $5::jsonb)`,
      [
        locRow.id,
        actor || null,
        locRow.status,
        reason,
        JSON.stringify({ keepRow: true, keepFlowInstance: true }),
      ],
    );
  }

  const klass = await client.query<{ class_id: string; class_name: string; profile_id: string | null }>(
    `UPDATE internship.operational_class_students s
     SET status = 'inactive', updated_at = NOW()
     FROM internship.operational_classes oc
     LEFT JOIN internship.class_grade_profiles gp ON gp.operational_class_id = oc.id
     WHERE s.operational_class_id = oc.id
       AND s.student_user_id = $1
       AND s.status = 'active'
       AND ${HOST_CLASS_SCOPE_SQL}
       AND NOT EXISTS (
         SELECT 1
         FROM internship.class_grade_profiles locked
         WHERE locked.operational_class_id = oc.id
           AND BTRIM(COALESCE(locked.workflow_status, '')) = 'manager_approved'
       )
     RETURNING oc.id::text AS class_id, oc.class_name, gp.id::text AS profile_id`,
    args,
  );
  if (klass.rows.length) {
    summary.classId = klass.rows[0]?.class_id ?? null;
    summary.className = klass.rows
      .map((row) => str(row.class_name) || 'کلاس‌بندی‌شده')
      .filter((name, index, all) => all.indexOf(name) === index)
      .join('، ');
    const seenProfiles = new Set<string>();
    for (const row of klass.rows) {
      const profileId = str(row.profile_id);
      if (!profileId || seenProfiles.has(profileId)) continue;
      seenProfiles.add(profileId);
      await refreshProfileProgressCounts(profileId, client);
    }
  }

  const reports = await client.query(
    `UPDATE internship.daily_reports
     SET status = 'voided', updated_at = NOW()
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) <> 'voided'
       AND ${hostArtifactScopeSql('internship.daily_reports')}`,
    args,
  );
  summary.dailyReportsVoided = reports.rowCount ?? 0;

  const surveys = await client.query(
    `UPDATE internship.course_surveys
     SET voided_at = NOW(),
         voided_by_user_id = $4,
         void_reason = $5
     WHERE student_user_id = $1
       AND voided_at IS NULL
       AND ${hostArtifactScopeSql('internship.course_surveys')}`,
    [...args, actor, reason],
  );
  summary.surveysVoided = surveys.rowCount ?? 0;

  const workplace = await client.query(
    `UPDATE internship.workplace_experiences
     SET status = 'cancelled', updated_at = NOW()
     WHERE student_user_id = $1
       AND status NOT IN ('cancelled', 'rejected')
       AND ${hostArtifactScopeSql('internship.workplace_experiences')}`,
    args,
  );
  summary.workplaceVoided = workplace.rowCount ?? 0;

  return summary;
}
