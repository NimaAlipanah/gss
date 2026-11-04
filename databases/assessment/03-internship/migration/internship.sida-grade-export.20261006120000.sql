-- Target DB: internship
-- Idempotent. وضعیت ارسال واقعی نمره به سیدا؛ جدا از target_synced_at که با تأیید مدیر پر می‌شود.

BEGIN;

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS sida_export_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS sida_sent_at TIMESTAMPTZ;

ALTER TABLE internship.class_student_grades
  ADD COLUMN IF NOT EXISTS sida_sent_at TIMESTAMPTZ;
ALTER TABLE internship.class_student_grades
  ADD COLUMN IF NOT EXISTS sida_last_error TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_student_grades
  ADD COLUMN IF NOT EXISTS sida_response JSONB;

COMMENT ON COLUMN internship.class_grade_profiles.sida_export_status IS
  'none | partial | sent — فقط پس از پاسخ موفق سیدا';
COMMENT ON COLUMN internship.class_student_grades.sida_sent_at IS
  'زمان ثبت موفق نمره این هنرجو در سیدا';
COMMENT ON COLUMN internship.class_student_grades.sida_last_error IS
  'آخرین دلیل ثبت‌نشدن نمره این هنرجو در سیدا';

COMMIT;
