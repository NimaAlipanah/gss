-- internship.workplace_experiences — تجربه بلافاصله بعد از تأیید محل
-- idempotent
-- محل خارج از هنرستان: تجربه روی ثبت محل می‌نشیند و workplace_id تا ساخته شدن مرکز در بانک خالی می‌ماند.
-- هیچ ردیفی نوشته نمی‌شود؛ فقط قید سست‌تر و ایندکس اضافه می‌شود.
-- ایندکس یکتا اگر دادهٔ تکراری فعال باشد ساخته نمی‌شود (NOTICE)؛ کنترل برنامه همچنان برقرار است.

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
