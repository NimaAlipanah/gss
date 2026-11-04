-- SUPERSEDED — جدول course_staff_hrm_submissions حذف شد (v9: قفل روی region_approved).
-- See: databases/internship-drop-course-staff-hrm-submissions.sql
-- این فایل را دوباره اجرا نکنید.
--
-- Outbox-ready HRM submission for internship admin staff assignment (legacy).
--
--   psql $INTERNSHIP_DATABASE_URL -f databases/internship-staff-hrm-outbox-migration.sql

BEGIN;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'draft';

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS delivery_attempts INTEGER NOT NULL DEFAULT 0;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS delivery_last_error TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS delivery_next_attempt_at TIMESTAMP;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS delivery_sent_at TIMESTAMP;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS outbox_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS region_approved_at TIMESTAMP;

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS region_approved_by TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_cshs_delivery_ready
  ON internship.course_staff_hrm_submissions (delivery_status, delivery_next_attempt_at)
  WHERE delivery_status IN ('ready', 'failed');

COMMENT ON COLUMN internship.course_staff_hrm_submissions.payload IS
  'بستهٔ قابل ارسال به HRM (پرسنل + ساعات + context مدرسه/دوره) — منبع حقیقت برای sender آینده';

COMMENT ON COLUMN internship.course_staff_hrm_submissions.delivery_status IS
  'draft | ready | sending | sent | failed — sender آینده فقط ready/failed را می‌خواند';

COMMIT;
