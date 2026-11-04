-- internship.workplace_experiences — تجربهٔ دوره و تصویر اطلاعاتی
-- idempotent
-- ردیف‌های منتشرشده: body و rating و status و workplace_id و نام و زمان‌ها نوشته نمی‌شوند.
-- rating_subject ردیف موجود با DEFAULT برابر workplace می‌ماند.
-- بک‌فیل فقط context_snapshot خالی و workplace_id پر را پر می‌کند.

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS rating_subject TEXT NOT NULL DEFAULT 'workplace';

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS location_scope TEXT;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS location_registration_id UUID;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS operational_class_id UUID;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS course_permission_id TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS context_snapshot JSONB;

ALTER TABLE internship.workplace_experiences
  ALTER COLUMN workplace_id DROP NOT NULL;

DO $we_status$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'workplace_experiences_status_chk'
      AND pg_get_constraintdef(oid) LIKE '%submitted%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_status_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_status_chk
      CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected'));
  END IF;
END
$we_status$;

DO $we_subject$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workplace_experiences_rating_subject_chk'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_rating_subject_chk
      CHECK (rating_subject IN ('workplace', 'course'));
  END IF;
END
$we_subject$;

DO $we_scope$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workplace_experiences_location_scope_chk'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_location_scope_chk
      CHECK (location_scope IS NULL OR location_scope IN ('inside_school', 'outside_school'));
  END IF;
END
$we_scope$;

DO $we_target$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workplace_experiences_subject_target_chk'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_subject_target_chk
      CHECK (
        (rating_subject = 'workplace' AND workplace_id IS NOT NULL)
        OR (rating_subject = 'course' AND workplace_id IS NULL)
      );
  END IF;
END
$we_target$;

DO $we_loc_fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workplace_experiences_location_fk'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_location_fk
      FOREIGN KEY (location_registration_id)
      REFERENCES internship.location_registrations(id)
      ON DELETE SET NULL;
  END IF;
END
$we_loc_fk$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_we_student_course_location_active
  ON internship.workplace_experiences (student_user_id, location_registration_id)
  WHERE rating_subject = 'course'
    AND status IN ('draft', 'submitted')
    AND location_registration_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_we_review_recent
  ON internship.workplace_experiences (school_org_path, updated_at DESC)
  WHERE status IN ('pending_review', 'submitted', 'approved', 'rejected');

CREATE INDEX IF NOT EXISTS idx_we_context_missing
  ON internship.workplace_experiences (id)
  WHERE context_snapshot IS NULL AND workplace_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_we_approved_workplace_rating
  ON internship.workplace_experiences (workplace_id)
  WHERE status = 'approved'
    AND rating_subject = 'workplace'
    AND rating IS NOT NULL;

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

DO $we_class_fk$
BEGIN
  IF to_regclass('internship.operational_classes') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint WHERE conname = 'workplace_experiences_class_fk'
     ) THEN
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_class_fk
      FOREIGN KEY (operational_class_id)
      REFERENCES internship.operational_classes(id)
      ON DELETE SET NULL;
  END IF;
END
$we_class_fk$;
