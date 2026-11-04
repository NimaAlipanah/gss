/**
 * ارتقای اسکیمای تجربیات — فقط افزودن ستون و قید.
 * ردیف‌های موجود: rating_subject پیش‌فرض workplace؛ workplace_id و متن و امتیاز و وضعیت دست نمی‌خورند.
 */
export const WORKPLACE_EXPERIENCE_COURSE_SCHEMA_SQL = `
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
`;

/**
 * تجربهٔ محل خارج از هنرستان قبل از ساخته شدن مرکز در بانک ثبت می‌شود (workplace_id خالی).
 * فقط قید سست‌تر می‌شود؛ ایندکس یکتا اگر دادهٔ تکراری باشد ساخته نمی‌شود تا راه‌اندازی نخوابد.
 */
export const WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL = `
DO $we_target_v2$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'workplace_experiences_subject_target_chk'
      AND pg_get_constraintdef(oid) NOT LIKE '%workplace_id IS NOT NULL%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_subject_target_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_subject_target_chk
      CHECK (rating_subject = 'workplace' OR workplace_id IS NULL);
  END IF;
END
$we_target_v2$;

DO $we_location_unique$
BEGIN
  IF to_regclass('internship.uq_we_student_workplace_location_active') IS NULL THEN
    IF EXISTS (
      SELECT 1
      FROM internship.workplace_experiences
      WHERE rating_subject = 'workplace'
        AND status IN ('draft', 'pending_review', 'approved')
        AND location_registration_id IS NOT NULL
      GROUP BY student_user_id, location_registration_id
      HAVING COUNT(*) > 1
    ) THEN
      RAISE NOTICE 'uq_we_student_workplace_location_active skipped: duplicate active rows';
    ELSE
      CREATE UNIQUE INDEX uq_we_student_workplace_location_active
        ON internship.workplace_experiences (student_user_id, location_registration_id)
        WHERE rating_subject = 'workplace'
          AND status IN ('draft', 'pending_review', 'approved')
          AND location_registration_id IS NOT NULL;
    END IF;
  END IF;
END
$we_location_unique$;

CREATE INDEX IF NOT EXISTS idx_we_location_registration
  ON internship.workplace_experiences (location_registration_id)
  WHERE location_registration_id IS NOT NULL;
`;

/**
 * حذف نرم توسط هنرجو قبل از مشاهده یا اقدام مدیر (status = withdrawn).
 * manager_seen_at: وقتی مدیر یا کارشناس همان تجربه را با POST /seen باز کند (نه GET و نه لود فهرست).
 * submitted تا قبل از مشاهدهٔ همان ردیف قابل حذف است.
 * فقط ستون و قید اضافه می‌شود؛ هیچ ردیفی نوشته نمی‌شود.
 */
export const WORKPLACE_EXPERIENCE_WITHDRAWN_SQL = `
ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMPTZ;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS manager_seen_at TIMESTAMPTZ;

DO $we_status_withdrawn$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'workplace_experiences_status_chk'
      AND pg_get_constraintdef(oid) LIKE '%withdrawn%'
      AND pg_get_constraintdef(oid) LIKE '%cancelled%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_status_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_status_chk
      CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected', 'withdrawn', 'cancelled'));
  END IF;
END
$we_status_withdrawn$;
`;

export const WORKPLACE_EXPERIENCE_CLASS_FK_SQL = `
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
`;
