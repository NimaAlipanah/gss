-- Target DB: internship
-- Idempotent. ردیف‌ها پاک نمی‌شوند؛ فقط وضعیت باطل و ایندکس یکتای «ثبت جاری» عوض می‌شود.

BEGIN;

-- ثبت محل: یک ثبت جاری برای هر هنرجو؛ ردیف‌های cancelled برای سابقه می‌مانند.
ALTER TABLE internship.location_registrations
  DROP CONSTRAINT IF EXISTS location_registrations_student_user_id_key;
DROP INDEX IF EXISTS internship.location_registrations_student_user_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_lr_student_current
  ON internship.location_registrations (student_user_id)
  WHERE LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled';

COMMENT ON INDEX internship.uq_lr_student_current IS
  'حداکثر یک ثبت محل جاری برای هر هنرجو؛ ردیف باطل‌شده مانع ثبت جدید نمی‌شود.';

-- نظرسنجی: ردیف voided می‌ماند؛ ثبت مجدد روی همان دوره مجاز است.
ALTER TABLE internship.course_surveys
  ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
ALTER TABLE internship.course_surveys
  ADD COLUMN IF NOT EXISTS voided_by_user_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.course_surveys
  ADD COLUMN IF NOT EXISTS void_reason TEXT NOT NULL DEFAULT '';

DROP INDEX IF EXISTS internship.idx_course_surveys_student_permission;
CREATE UNIQUE INDEX IF NOT EXISTS uq_course_surveys_student_permission_live
  ON internship.course_surveys (student_user_id, course_permission_id)
  WHERE voided_at IS NULL;

-- گزارش روزانه: status=voided؛ یکتایی فقط روی گزارش معتبر.
DROP INDEX IF EXISTS internship.idx_daily_reports_student_date_class;
CREATE UNIQUE INDEX IF NOT EXISTS uq_daily_reports_student_date_class_live
  ON internship.daily_reports (student_user_id, report_date, operational_class_id)
  WHERE LOWER(BTRIM(status)) <> 'voided';

-- تجربه محیط کار: وضعیت cancelled به قید اضافه می‌شود (همراه withdrawn).
DO $we_cancelled$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'workplace_experiences_status_chk'
      AND pg_get_constraintdef(oid) LIKE '%cancelled%'
      AND pg_get_constraintdef(oid) LIKE '%withdrawn%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_status_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_status_chk
      CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected', 'withdrawn', 'cancelled'));
  END IF;
END
$we_cancelled$;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS operational_class_id UUID;

COMMIT;
