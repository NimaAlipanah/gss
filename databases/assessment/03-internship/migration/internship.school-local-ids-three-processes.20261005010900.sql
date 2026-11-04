-- Target DB: internship
-- Idempotent — ADD COLUMN IF NOT EXISTS. دادهٔ موجود دست نخورده می‌ماند (DEFAULT '').
-- Backfill مقدار (SQL + dblink، برای DBA):
--   internship.backfill-school-local-ids-three-processes.20261005020500.sql
--
-- کلاس‌بندی:
--   operational_classes.school_local_id
--   guest_teacher_memberships.origin_school_local_id + host_school_local_id
-- تخصیص ساعت:
--   course_staff_assignment_profiles.school_local_id + main_unit_local_id
--   course_staff_approved_snapshots.school_local_id + main_unit_local_id
-- نمره:
--   class_student_grades.student_national_id + sida_school_local_id
--   class_grade_finalized_snapshots.school_local_id
--   grades[] JSON در سرویس پر می‌شود (studentNationalId / sidaSchoolLocalId)

BEGIN;

ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_oc_school_local_id
  ON internship.operational_classes (school_local_id)
  WHERE BTRIM(school_local_id) <> '';
COMMENT ON COLUMN internship.operational_classes.school_local_id IS
  'کد واحد سازمانی مدرسه در لحظه ذخیره، کنار school_org_path';

ALTER TABLE internship.guest_teacher_memberships
  ADD COLUMN IF NOT EXISTS origin_school_local_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.guest_teacher_memberships
  ADD COLUMN IF NOT EXISTS host_school_local_id TEXT NOT NULL DEFAULT '';
COMMENT ON COLUMN internship.guest_teacher_memberships.origin_school_local_id IS
  'کد مدرسه مبدأ هنرآموز مهمان در لحظه ثبت';
COMMENT ON COLUMN internship.guest_teacher_memberships.host_school_local_id IS
  'کد مدرسه میزبان هنرآموز مهمان در لحظه ثبت';

ALTER TABLE internship.course_staff_assignment_profiles
  ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.course_staff_assignment_profiles
  ADD COLUMN IF NOT EXISTS main_unit_local_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_csap_school_local_id
  ON internship.course_staff_assignment_profiles (school_local_id)
  WHERE BTRIM(school_local_id) <> '';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.school_local_id IS
  'کد مدرسه پرونده تخصیص ساعت در لحظه ذخیره مدیر';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.main_unit_local_id IS
  'MainUnitCode همان مدرسه؛ ضمیمه = مدرسه اصلی، مستقل = برابر school_local_id';

ALTER TABLE internship.course_staff_approved_snapshots
  ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.course_staff_approved_snapshots
  ADD COLUMN IF NOT EXISTS main_unit_local_id TEXT NOT NULL DEFAULT '';
COMMENT ON COLUMN internship.course_staff_approved_snapshots.school_local_id IS
  'کپی school_local_id پرونده در لحظه تأیید منطقه';
COMMENT ON COLUMN internship.course_staff_approved_snapshots.main_unit_local_id IS
  'کپی main_unit_local_id پرونده در لحظه تأیید منطقه';

ALTER TABLE internship.class_student_grades
  ADD COLUMN IF NOT EXISTS student_national_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_student_grades
  ADD COLUMN IF NOT EXISTS sida_school_local_id TEXT NOT NULL DEFAULT '';
COMMENT ON COLUMN internship.class_student_grades.student_national_id IS
  'کد ملی هنرجو برای ارسال به سیدا (StudentId)';
COMMENT ON COLUMN internship.class_student_grades.sida_school_local_id IS
  'SchoolId سیدا: عادی کد کلاس؛ مهمان کد مبدأ';

ALTER TABLE internship.class_grade_finalized_snapshots
  ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
COMMENT ON COLUMN internship.class_grade_finalized_snapshots.school_local_id IS
  'کد مدرسه میزبان کلاس در لحظه تأیید مدیر';

COMMIT;
