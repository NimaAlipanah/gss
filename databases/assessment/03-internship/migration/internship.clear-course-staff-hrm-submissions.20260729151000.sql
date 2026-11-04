-- Deprecated F07 HRM outbox data cleanup.
-- فقط داده‌های legacy را حذف می‌کند؛ ساختار جدول را drop نمی‌کند.
-- اگر بعدش خواستید ساختار هم حذف شود، migration رسمی drop را اجرا کنید:
--   databases/assessment/03-internship/migration/internship.drop-course-staff-hrm-submissions.20260729083754.sql

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'internship'
      AND table_name = 'course_staff_hrm_submissions'
  ) THEN
    EXECUTE 'TRUNCATE TABLE internship.course_staff_hrm_submissions RESTART IDENTITY';
  END IF;
END $$;
