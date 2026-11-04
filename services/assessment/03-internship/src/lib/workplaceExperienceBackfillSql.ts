/**
 * بک‌فیل یک‌بارهٔ تصویر تجربهٔ قدیمی.
 * فقط ردیف‌هایی که workplace_id دارند و context_snapshot ندارند.
 * ستون‌های body، rating، status، workplace_id، student_user_id، student_name و زمان‌ها نوشته نمی‌شوند.
 */
export const WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL = `
DO $we_backfill$
DECLARE
  has_class boolean;
BEGIN
  has_class := to_regclass('internship.operational_class_students') IS NOT NULL
    AND to_regclass('internship.operational_classes') IS NOT NULL;

  IF has_class THEN
    UPDATE internship.workplace_experiences AS e
    SET
      location_registration_id = picked.location_id,
      location_scope = picked.location_scope,
      operational_class_id = picked.class_id,
      course_permission_id = COALESCE(picked.course_permission_id, ''),
      context_snapshot = picked.snapshot
    FROM (
      SELECT
        e2.id,
        lr.id AS location_id,
        CASE
          WHEN lr.id IS NULL THEN NULL
          WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope', '')) IN ('inside_school', 'outside_school')
            THEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope'))
          WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', '')) = 'inside_school_classify' THEN 'inside_school'
          ELSE 'outside_school'
        END AS location_scope,
        cls.id AS class_id,
        NULLIF(BTRIM(COALESCE(cls.course_permission_id, '')), '') AS course_permission_id,
        jsonb_build_object(
          'schemaVersion', 1,
          'source', 'backfill',
          'capturedAt', to_jsonb(NOW()),
          'ratingSubject', 'workplace',
          'studentName', COALESCE(NULLIF(BTRIM(e2.student_name), ''), ''),
          'schoolName', COALESCE(NULLIF(BTRIM(lr.school), ''), ''),
          'schoolOrgPath', COALESCE(NULLIF(BTRIM(e2.school_org_path), ''), ''),
          'locationRegistrationId', COALESCE(lr.id::text, ''),
          'locationOrgName', COALESCE(NULLIF(BTRIM(lr.org_name), ''), ''),
          'locationScope', CASE
            WHEN lr.id IS NULL THEN ''
            WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope', '')) IN ('inside_school', 'outside_school')
              THEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope'))
            WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', '')) = 'inside_school_classify' THEN 'inside_school'
            ELSE 'outside_school'
          END,
          'placementMode', COALESCE(NULLIF(BTRIM(lr.form_data->>'placementMode'), ''), ''),
          'academicYear', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'academicYear', lr.form_data->>'academic_year', '')), ''), ''),
          'periodType', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')), ''), ''),
          'periodTypeLabel', CASE LOWER(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')))
            WHEN 'summer' THEN 'تابستان'
            WHEN 'during_year' THEN 'ضمن‌سال'
            WHEN 'during-year' THEN 'ضمن‌سال'
            ELSE COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')), ''), '')
          END,
          'grade', COALESCE(NULLIF(BTRIM(lr.form_data->>'grade'), ''), ''),
          'majorCode', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', lr.form_data->>'sidaMajorId', '')), ''), ''),
          'majorTitle', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', lr.form_data->>'field', '')), ''), ''),
          'majorLabel', CASE
            WHEN NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', '')), '') IS NOT NULL
             AND NULLIF(BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', '')), '') IS NOT NULL
             AND BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', ''))
                 IS DISTINCT FROM BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', ''))
            THEN BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName'))
                 || ' / '
                 || BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major'))
            ELSE COALESCE(
              NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', lr.form_data->>'majorCode', lr.form_data->>'major', '')), ''),
              ''
            )
          END,
          'className', COALESCE(NULLIF(BTRIM(cls.class_name), ''), ''),
          'operationalClassId', COALESCE(cls.id::text, ''),
          'coursePermissionId', COALESCE(NULLIF(BTRIM(cls.course_permission_id), ''), ''),
          'courseTitle', '',
          'workplaceId', COALESCE(e2.workplace_id::text, ''),
          'workplaceName', COALESCE(NULLIF(BTRIM(w.name), ''), '')
        ) AS snapshot
      FROM internship.workplace_experiences e2
      JOIN internship.internship_workplaces w ON w.id = e2.workplace_id
      LEFT JOIN LATERAL (
        SELECT lr.id, lr.school, lr.org_name, lr.form_data
        FROM internship.location_registrations lr
        WHERE lr.student_user_id = e2.student_user_id
          AND LOWER(BTRIM(lr.status)) IN ('approved', 'finalized')
          AND (
            (w.source_registration_id IS NOT NULL AND lr.id = w.source_registration_id)
            OR (
              w.source_registration_id IS NULL
              AND (
                (
                  BTRIM(COALESCE(w.meta->>'registrationId', '')) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  AND lr.id = BTRIM(w.meta->>'registrationId')::uuid
                )
                OR BTRIM(COALESCE(w.meta->>'registrationId', '')) = ''
              )
            )
          )
        ORDER BY
          CASE
            WHEN w.source_registration_id IS NOT NULL AND lr.id = w.source_registration_id THEN 0
            WHEN lr.id::text = BTRIM(COALESCE(w.meta->>'registrationId', '')) THEN 1
            ELSE 2
          END,
          lr.updated_at DESC NULLS LAST
        LIMIT 1
      ) lr ON TRUE
      LEFT JOIN LATERAL (
        SELECT oc.id, oc.class_name, oc.course_permission_id
        FROM internship.operational_class_students ocs
        INNER JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
        WHERE ocs.student_user_id = e2.student_user_id
          AND ocs.status = 'active'
          AND oc.classification_complete = true
          AND COALESCE(oc.status, '') NOT IN ('archived', 'deleted')
        ORDER BY ocs.assigned_at DESC NULLS LAST
        LIMIT 1
      ) cls ON TRUE
      WHERE e2.context_snapshot IS NULL
        AND e2.workplace_id IS NOT NULL
    ) AS picked
    WHERE e.id = picked.id
      AND e.context_snapshot IS NULL
      AND e.workplace_id IS NOT NULL;
  ELSE
    UPDATE internship.workplace_experiences AS e
    SET
      location_registration_id = picked.location_id,
      location_scope = picked.location_scope,
      operational_class_id = NULL,
      course_permission_id = '',
      context_snapshot = picked.snapshot
    FROM (
      SELECT
        e2.id,
        lr.id AS location_id,
        CASE
          WHEN lr.id IS NULL THEN NULL
          WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope', '')) IN ('inside_school', 'outside_school')
            THEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope'))
          WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', '')) = 'inside_school_classify' THEN 'inside_school'
          ELSE 'outside_school'
        END AS location_scope,
        jsonb_build_object(
          'schemaVersion', 1,
          'source', 'backfill',
          'capturedAt', to_jsonb(NOW()),
          'ratingSubject', 'workplace',
          'studentName', COALESCE(NULLIF(BTRIM(e2.student_name), ''), ''),
          'schoolName', COALESCE(NULLIF(BTRIM(lr.school), ''), ''),
          'schoolOrgPath', COALESCE(NULLIF(BTRIM(e2.school_org_path), ''), ''),
          'locationRegistrationId', COALESCE(lr.id::text, ''),
          'locationOrgName', COALESCE(NULLIF(BTRIM(lr.org_name), ''), ''),
          'locationScope', CASE
            WHEN lr.id IS NULL THEN ''
            WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope', '')) IN ('inside_school', 'outside_school')
              THEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', lr.form_data->>'locationScope'))
            WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', '')) = 'inside_school_classify' THEN 'inside_school'
            ELSE 'outside_school'
          END,
          'placementMode', COALESCE(NULLIF(BTRIM(lr.form_data->>'placementMode'), ''), ''),
          'academicYear', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'academicYear', lr.form_data->>'academic_year', '')), ''), ''),
          'periodType', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')), ''), ''),
          'periodTypeLabel', CASE LOWER(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')))
            WHEN 'summer' THEN 'تابستان'
            WHEN 'during_year' THEN 'ضمن‌سال'
            WHEN 'during-year' THEN 'ضمن‌سال'
            ELSE COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'periodType', lr.form_data->>'period_type', '')), ''), '')
          END,
          'grade', COALESCE(NULLIF(BTRIM(lr.form_data->>'grade'), ''), ''),
          'majorCode', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', lr.form_data->>'sidaMajorId', '')), ''), ''),
          'majorTitle', COALESCE(NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', lr.form_data->>'field', '')), ''), ''),
          'majorLabel', CASE
            WHEN NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', '')), '') IS NOT NULL
             AND NULLIF(BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', '')), '') IS NOT NULL
             AND BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', ''))
                 IS DISTINCT FROM BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major', ''))
            THEN BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName'))
                 || ' / '
                 || BTRIM(COALESCE(lr.form_data->>'majorCode', lr.form_data->>'major'))
            ELSE COALESCE(
              NULLIF(BTRIM(COALESCE(lr.form_data->>'majorTitle', lr.form_data->>'majorName', lr.form_data->>'majorCode', lr.form_data->>'major', '')), ''),
              ''
            )
          END,
          'className', '',
          'operationalClassId', '',
          'coursePermissionId', '',
          'courseTitle', '',
          'workplaceId', COALESCE(e2.workplace_id::text, ''),
          'workplaceName', COALESCE(NULLIF(BTRIM(w.name), ''), '')
        ) AS snapshot
      FROM internship.workplace_experiences e2
      JOIN internship.internship_workplaces w ON w.id = e2.workplace_id
      LEFT JOIN LATERAL (
        SELECT lr.id, lr.school, lr.org_name, lr.form_data
        FROM internship.location_registrations lr
        WHERE lr.student_user_id = e2.student_user_id
          AND LOWER(BTRIM(lr.status)) IN ('approved', 'finalized')
          AND (
            (w.source_registration_id IS NOT NULL AND lr.id = w.source_registration_id)
            OR (
              w.source_registration_id IS NULL
              AND (
                (
                  BTRIM(COALESCE(w.meta->>'registrationId', '')) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  AND lr.id = BTRIM(w.meta->>'registrationId')::uuid
                )
                OR BTRIM(COALESCE(w.meta->>'registrationId', '')) = ''
              )
            )
          )
        ORDER BY
          CASE
            WHEN w.source_registration_id IS NOT NULL AND lr.id = w.source_registration_id THEN 0
            WHEN lr.id::text = BTRIM(COALESCE(w.meta->>'registrationId', '')) THEN 1
            ELSE 2
          END,
          lr.updated_at DESC NULLS LAST
        LIMIT 1
      ) lr ON TRUE
      WHERE e2.context_snapshot IS NULL
        AND e2.workplace_id IS NOT NULL
    ) AS picked
    WHERE e.id = picked.id
      AND e.context_snapshot IS NULL
      AND e.workplace_id IS NOT NULL;
  END IF;
END
$we_backfill$;
`;

/** ستون‌هایی که بک‌فیل اجازهٔ نوشتن دارد. بقیهٔ ردیف منتشرشده باید ثابت بماند. */
export const WORKPLACE_EXPERIENCE_BACKFILL_MUTABLE_COLUMNS = [
  'location_registration_id',
  'location_scope',
  'operational_class_id',
  'course_permission_id',
  'context_snapshot',
] as const;

const BACKFILL_FORBIDDEN_ASSIGNMENTS = [
  'body',
  'rating',
  'status',
  'workplace_id',
  'student_user_id',
  'student_name',
  'school_org_path',
  'reviewer_user_id',
  'reviewed_at',
  'created_at',
  'updated_at',
  'rating_subject',
] as const;

export function assertWorkplaceExperienceBackfillDoesNotRewritePublishedColumns(
  sql: string,
): string[] {
  const violations: string[] = [];
  const updates = sql.split(/UPDATE\s+internship\.workplace_experiences/gi).slice(1);
  if (!updates.length) {
    violations.push('هیچ UPDATE روی workplace_experiences در بک‌فیل نیست.');
    return violations;
  }
  for (const chunk of updates) {
    const setAt = chunk.search(/\bSET\b/i);
    const whereAt = chunk.search(/\bWHERE\b/i);
    if (setAt < 0 || whereAt < 0 || whereAt < setAt) {
      violations.push('بند SET/WHERE بک‌فیل پیدا نشد.');
      continue;
    }
    const setClause = chunk.slice(setAt, whereAt);
    for (const column of BACKFILL_FORBIDDEN_ASSIGNMENTS) {
      const assignment = new RegExp(`\\b${column}\\s*=`, 'i');
      if (assignment.test(setClause)) violations.push(`ست ستون ممنوع: ${column}`);
    }
  }
  return violations;
}
