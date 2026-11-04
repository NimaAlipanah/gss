-- عوامل مدارس غیردولتی: منبع شخص و وجود ابلاغ HRM روی ردیف تخصیص،
-- و نوع مدرسه (sida2.organizationtype_id) روی پروندهٔ تخصیص نیرو.
-- idempotent

ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS personnel_source TEXT NOT NULL DEFAULT 'hrm_eblagh';

ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS has_hrm_eblagh BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE internship.course_staff_assignment_profiles
  ADD COLUMN IF NOT EXISTS school_ownership TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.course_staff_assignment_profiles
  ADD COLUMN IF NOT EXISTS organizationtype_id INTEGER;

COMMENT ON COLUMN internship.course_admin_staff_assignments.personnel_source IS
  'منبع عامل در لحظهٔ ذخیره: hrm_eblagh یا school_personnel_view — از سرور، نه از کلاینت';

COMMENT ON COLUMN internship.course_admin_staff_assignments.has_hrm_eblagh IS
  'آیا این نفر در لحظهٔ تخصیص ابلاغ HRM داشته است';

COMMENT ON COLUMN internship.course_admin_staff_assignments.meta IS
  'عکس HRM/view و نوع مدرسه در لحظهٔ تخصیص';

COMMENT ON COLUMN internship.course_staff_assignment_profiles.school_ownership IS
  'government یا non_government از sida2.organizationtype_id در لحظهٔ ذخیره';

COMMENT ON COLUMN internship.course_staff_assignment_profiles.organizationtype_id IS
  'کد نوع سازمان سیدا در لحظهٔ ذخیره';
