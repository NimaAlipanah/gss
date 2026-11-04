-- Target DB: internship
-- Idempotent — ADD COLUMN IF NOT EXISTS + constraint فقط اگر نباشد (بدون DROP).
-- ویو HRM در این فایل ساخته نمی‌شود؛ فقط بستر ستون‌ها برای مصرف بعدی.
-- دادهٔ موجود دست نخورده می‌ماند. مقدار با بک‌فیل:
--   internship.backfill-educational-class-staff-hrm.20261005180100.sql
--
-- کلاس: نوع مدرسه، کد نوع سازمان سیدا، جنسیت مرکز
-- تخصیص آموزشی: هویت HRM + staff_origin_kind (مهمان / دستی / دولتی‌ابلاغ / غیردولتی‌ابلاغ / غیردولتی‌ویو)

BEGIN;

ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS school_ownership TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS organizationtype_id INTEGER;
ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS school_gender TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN internship.operational_classes.school_ownership IS
  'government یا non_government از sida2.organizationtype_id در لحظه ذخیره کلاس';
COMMENT ON COLUMN internship.operational_classes.organizationtype_id IS
  'کد نوع سازمان سیدا در لحظه ذخیره کلاس';
COMMENT ON COLUMN internship.operational_classes.school_gender IS
  'جنسیت مرکز: male / female / both از sida2.gendertype';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_oc_school_ownership'
      AND conrelid = 'internship.operational_classes'::regclass
  ) THEN
    ALTER TABLE internship.operational_classes
      ADD CONSTRAINT chk_oc_school_ownership
      CHECK (school_ownership IN ('', 'government', 'non_government'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_oc_school_gender'
      AND conrelid = 'internship.operational_classes'::regclass
  ) THEN
    ALTER TABLE internship.operational_classes
      ADD CONSTRAINT chk_oc_school_gender
      CHECK (school_gender IN ('', 'male', 'female', 'both'));
  END IF;
END $$;

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS employee_id TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS org_position_code TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS first_name TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS last_name TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS has_hrm_eblagh BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS personnel_source TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS staff_origin_kind TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN internship.class_staff_assignments.employee_id IS
  'کد پرسنلی HRM یا ویو غیردولتی در لحظه تخصیص مربی';
COMMENT ON COLUMN internship.class_staff_assignments.org_position_code IS
  'کد پست ابلاغی در لحظه تخصیص';
COMMENT ON COLUMN internship.class_staff_assignments.first_name IS
  'نام از ابلاغ/ویو در لحظه تخصیص';
COMMENT ON COLUMN internship.class_staff_assignments.last_name IS
  'نام خانوادگی از ابلاغ/ویو در لحظه تخصیص';
COMMENT ON COLUMN internship.class_staff_assignments.has_hrm_eblagh IS
  'آیا در لحظه تخصیص ابلاغ HRM داشته است';
COMMENT ON COLUMN internship.class_staff_assignments.personnel_source IS
  'hrm_eblagh یا school_personnel_view — از سرور';
COMMENT ON COLUMN internship.class_staff_assignments.staff_origin_kind IS
  'guest_teacher | manual_roster | government_hrm | nongov_hrm | nongov_view — snapshot تخصیص';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_csa_personnel_source'
      AND conrelid = 'internship.class_staff_assignments'::regclass
  ) THEN
    ALTER TABLE internship.class_staff_assignments
      ADD CONSTRAINT chk_csa_personnel_source
      CHECK (personnel_source IN ('', 'hrm_eblagh', 'school_personnel_view'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_csa_staff_origin_kind'
      AND conrelid = 'internship.class_staff_assignments'::regclass
  ) THEN
    ALTER TABLE internship.class_staff_assignments
      ADD CONSTRAINT chk_csa_staff_origin_kind
      CHECK (staff_origin_kind IN (
        '', 'guest_teacher', 'manual_roster', 'government_hrm', 'nongov_hrm', 'nongov_view'
      ));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_csa_staff_origin_kind
  ON internship.class_staff_assignments (staff_origin_kind)
  WHERE BTRIM(staff_origin_kind) <> '';
CREATE INDEX IF NOT EXISTS idx_csa_employee_id
  ON internship.class_staff_assignments (employee_id)
  WHERE BTRIM(employee_id) <> '';

COMMIT;
