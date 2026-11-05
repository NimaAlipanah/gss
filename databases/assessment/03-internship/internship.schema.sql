-- internship DB schema baseline (canonical)
-- اجرا: psql -h localhost -U postgres -d internship -f databases/assessment/03-internship/internship.schema.sql
--
-- مایگریشن‌هایی که باید بعد از این اجرا بشن (روی DB زنده):
--   migration/internship.guest-student-membership-events.20260929.sql   ← backfill عضویت مهمان
--   migration/internship.course-staff-approved-snapshots.20260921234600.sql ← backfill اسنپ‌شات
--   migration/internship.mgcm-unique-per-host-school.20260930130000.sql ← تغییر index یکتایی
--   migration/internship.roster-removal-void.20261006120000.sql         ← index void/cancel
--   migration/internship.workplace-experiences-location-anchor.20260930120000.sql ← تغییر constraint
--   migration/internship.backfill-grade-score-quarter.20260924123000.sql ← backfill نمرات
--
CREATE SCHEMA IF NOT EXISTS internship;

CREATE TABLE IF NOT EXISTS internship.location_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id TEXT NOT NULL UNIQUE,
  student_name TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  org_name TEXT NOT NULL DEFAULT '',
  org_type TEXT NOT NULL DEFAULT '',
  assigned_by_manager BOOLEAN NOT NULL DEFAULT false,
  manager_decision_by TEXT,
  manager_decision_at TIMESTAMP,
  manager_decision_note TEXT NOT NULL DEFAULT '',
  correction_note TEXT NOT NULL DEFAULT '',
  rejection_note TEXT NOT NULL DEFAULT '',
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  flow_key TEXT,
  flow_instance_id TEXT,
  current_node TEXT,
  tracking_code TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lr_school_path ON internship.location_registrations (school_org_path);
CREATE INDEX IF NOT EXISTS idx_lr_status ON internship.location_registrations (status);
CREATE INDEX IF NOT EXISTS idx_lr_student ON internship.location_registrations (student_user_id);
CREATE INDEX IF NOT EXISTS idx_lr_flow_instance ON internship.location_registrations (flow_instance_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_lr_flow_instance_unique
  ON internship.location_registrations (flow_instance_id)
  WHERE flow_instance_id IS NOT NULL AND flow_instance_id <> '';
-- یک ثبت جاری برای هر هنرجو؛ ردیف‌های cancelled برای سابقه می‌مانند
CREATE UNIQUE INDEX IF NOT EXISTS uq_lr_student_current
  ON internship.location_registrations (student_user_id)
  WHERE LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled';

CREATE TABLE IF NOT EXISTS internship.location_registration_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES internship.location_registrations(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL DEFAULT '',
  from_status TEXT,
  to_status TEXT,
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lre_registration
  ON internship.location_registration_events (registration_id, created_at);

-- ایندکس‌های گزارش تحلیلی ثبت محل
CREATE INDEX IF NOT EXISTS idx_lr_analytics_cohort_updated
  ON internship.location_registrations (updated_at DESC, created_at DESC)
  WHERE LOWER(BTRIM(status)) <> 'draft'
    AND BTRIM(COALESCE(school_org_path, '')) <> ''
    AND BTRIM(COALESCE(school_org_path, '')) <> 'نامشخص';

CREATE INDEX IF NOT EXISTS idx_lr_status_updated_at
  ON internship.location_registrations (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS internship.finalized_internship_locations (
  registration_id UUID PRIMARY KEY REFERENCES internship.location_registrations(id) ON DELETE CASCADE,
  flow_instance_id TEXT,
  student_user_id TEXT NOT NULL,
  school_org_path TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  location_scope TEXT NOT NULL DEFAULT '',
  approval_code TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'STUDENT_SELF',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  finalized_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fil_school_path ON internship.finalized_internship_locations (school_org_path);
CREATE INDEX IF NOT EXISTS idx_fil_student ON internship.finalized_internship_locations (student_user_id);
CREATE INDEX IF NOT EXISTS idx_fil_approval_code ON internship.finalized_internship_locations (approval_code);

CREATE TABLE IF NOT EXISTS internship.internship_workplaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_org_path TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  org_type TEXT NOT NULL DEFAULT 'private',
  activity_field TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  org_identifier TEXT NOT NULL DEFAULT '',
  map_link TEXT NOT NULL DEFAULT '',
  map_lat TEXT NOT NULL DEFAULT '',
  map_lng TEXT NOT NULL DEFAULT '',
  supervisor_first_name TEXT NOT NULL DEFAULT '',
  supervisor_last_name TEXT NOT NULL DEFAULT '',
  supervisor_national_id TEXT NOT NULL DEFAULT '',
  supervisor_phone TEXT NOT NULL DEFAULT '',
  supervisor_role TEXT NOT NULL DEFAULT '',
  majors JSONB NOT NULL DEFAULT '[]'::jsonb,
  capacity_total INT,
  capacity_remaining INT,
  visibility_scope_type TEXT NOT NULL DEFAULT 'school_only',
  visibility_scope_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  source_registration_id UUID REFERENCES internship.location_registrations(id) ON DELETE SET NULL,
  created_by TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_iw_school_path ON internship.internship_workplaces (school_org_path);
CREATE INDEX IF NOT EXISTS idx_iw_status ON internship.internship_workplaces (status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_iw_source_registration
  ON internship.internship_workplaces (source_registration_id)
  WHERE source_registration_id IS NOT NULL;

-- تجربیات هنرجو روی بانک مراکز (با تأیید مدیر)
-- rating_subject: 'workplace' = نظر روی مرکز، 'course' = نظر روی دوره
CREATE TABLE IF NOT EXISTS internship.workplace_experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workplace_id UUID REFERENCES internship.internship_workplaces(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  rating INT,
  rating_subject TEXT NOT NULL DEFAULT 'workplace',
  status TEXT NOT NULL DEFAULT 'draft',
  reviewer_user_id TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  manager_seen_at TIMESTAMPTZ,
  location_scope TEXT,
  location_registration_id UUID REFERENCES internship.location_registrations(id) ON DELETE SET NULL,
  operational_class_id UUID,
  course_permission_id TEXT NOT NULL DEFAULT '',
  context_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT workplace_experiences_status_chk
    CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected', 'withdrawn', 'cancelled')),
  CONSTRAINT workplace_experiences_rating_chk
    CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  CONSTRAINT workplace_experiences_rating_subject_chk
    CHECK (rating_subject IN ('workplace', 'course')),
  CONSTRAINT workplace_experiences_location_scope_chk
    CHECK (location_scope IS NULL OR location_scope IN ('inside_school', 'outside_school')),
  CONSTRAINT workplace_experiences_subject_target_chk
    CHECK (rating_subject = 'workplace' OR workplace_id IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_we_workplace_status
  ON internship.workplace_experiences (workplace_id, status);
CREATE INDEX IF NOT EXISTS idx_we_school_status
  ON internship.workplace_experiences (school_org_path, status);
CREATE INDEX IF NOT EXISTS idx_we_student
  ON internship.workplace_experiences (student_user_id);
CREATE INDEX IF NOT EXISTS idx_we_pending
  ON internship.workplace_experiences (status, updated_at DESC)
  WHERE status = 'pending_review';
CREATE UNIQUE INDEX IF NOT EXISTS uq_we_student_workplace_active
  ON internship.workplace_experiences (student_user_id, workplace_id)
  WHERE status IN ('draft', 'pending_review', 'approved');
CREATE INDEX IF NOT EXISTS idx_we_student_workplace_status
  ON internship.workplace_experiences (student_user_id, workplace_id, status);
CREATE INDEX IF NOT EXISTS idx_we_workplace_approved
  ON internship.workplace_experiences (workplace_id, reviewed_at DESC NULLS LAST, created_at DESC)
  WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_we_pending_queue
  ON internship.workplace_experiences (updated_at ASC NULLS LAST, created_at ASC)
  WHERE status = 'pending_review';
CREATE INDEX IF NOT EXISTS idx_we_location_registration
  ON internship.workplace_experiences (location_registration_id)
  WHERE location_registration_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_we_review_recent
  ON internship.workplace_experiences (school_org_path, updated_at DESC)
  WHERE status IN ('pending_review', 'submitted', 'approved', 'rejected');
CREATE UNIQUE INDEX IF NOT EXISTS uq_we_student_course_location_active
  ON internship.workplace_experiences (student_user_id, location_registration_id)
  WHERE rating_subject = 'course'
    AND status IN ('draft', 'submitted')
    AND location_registration_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS internship.operational_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_org_path TEXT NOT NULL DEFAULT '',
  school_local_id TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  major TEXT NOT NULL DEFAULT '',
  major_group TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT '',
  max_students INT NOT NULL DEFAULT 30,
  course_permission_id TEXT NOT NULL DEFAULT '',
  timing_permission_id TEXT NOT NULL DEFAULT '',
  permission_item_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  period_type TEXT NOT NULL DEFAULT '',
  location_scope TEXT NOT NULL DEFAULT 'inside_school',
  status TEXT NOT NULL DEFAULT 'active',
  classification_complete BOOLEAN NOT NULL DEFAULT false,
  class_staff_status TEXT NOT NULL DEFAULT 'pending',
  supervisor_id TEXT,
  supervisor_assigned_at TIMESTAMP,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  school_ownership TEXT NOT NULL DEFAULT '',
  organizationtype_id INTEGER,
  school_gender TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_oc_school_ownership CHECK (school_ownership IN ('', 'government', 'non_government')),
  CONSTRAINT chk_oc_school_gender CHECK (school_gender IN ('', 'male', 'female', 'both'))
);

CREATE INDEX IF NOT EXISTS idx_oc_school_path ON internship.operational_classes (school_org_path);
CREATE INDEX IF NOT EXISTS idx_oc_course_perm ON internship.operational_classes (course_permission_id);
CREATE INDEX IF NOT EXISTS idx_oc_class_staff_status ON internship.operational_classes (class_staff_status);
CREATE INDEX IF NOT EXISTS idx_oc_school_course ON internship.operational_classes (school_org_path, course_permission_id);
CREATE INDEX IF NOT EXISTS idx_oc_school_local_id
  ON internship.operational_classes (school_local_id)
  WHERE BTRIM(school_local_id) <> '';
COMMENT ON COLUMN internship.operational_classes.school_local_id IS
  'کد واحد سازمانی مدرسه در لحظه ذخیره، کنار school_org_path';
COMMENT ON COLUMN internship.operational_classes.school_ownership IS
  'government یا non_government از sida2.organizationtype_id در لحظه ذخیره کلاس';
COMMENT ON COLUMN internship.operational_classes.organizationtype_id IS
  'کد نوع سازمان سیدا در لحظه ذخیره کلاس';
COMMENT ON COLUMN internship.operational_classes.school_gender IS
  'جنسیت مرکز: male / female / both از sida2.gendertype';

-- عضویت هنرجو (منبع حقیقت لیست کلاس)
CREATE TABLE IF NOT EXISTS internship.operational_class_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (operational_class_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_ocs_class ON internship.operational_class_students (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_ocs_student ON internship.operational_class_students (student_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ocs_student_active
  ON internship.operational_class_students (student_user_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS internship.course_staff_assignment_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_permission_id TEXT NOT NULL,
  school_org_path TEXT NOT NULL DEFAULT '',
  school_local_id TEXT NOT NULL DEFAULT '',
  main_unit_local_id TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  timing_permission_id TEXT NOT NULL DEFAULT '',
  workflow_status TEXT NOT NULL DEFAULT 'not_started',
  flow_key TEXT,
  flow_instance_id TEXT,
  current_node TEXT,
  flow_business_state TEXT,
  tracking_code TEXT,
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  hour_cap_inside NUMERIC(12, 2) NOT NULL DEFAULT 0,
  hour_cap_outside NUMERIC(12, 2) NOT NULL DEFAULT 0,
  hour_cap_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  hour_cap_allocated NUMERIC(12, 2) NOT NULL DEFAULT 0,
  hour_cap_formula_version TEXT NOT NULL DEFAULT 'inside_x0.9_outside_x1.15',
  individual_hour_cap NUMERIC(10, 2) NOT NULL DEFAULT 146,
  region_status TEXT NOT NULL DEFAULT 'none',
  region_decision TEXT,
  region_comment TEXT NOT NULL DEFAULT '',
  region_reviewer_user_id TEXT,
  region_decided_at TIMESTAMP,
  hrm_status TEXT NOT NULL DEFAULT 'draft',
  hrm_rejection_reason TEXT NOT NULL DEFAULT '',
  hrm_submitted_at TIMESTAMP,
  hrm_submitted_by TEXT,
  hrm_responded_at TIMESTAMP,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (course_permission_id, school_org_path)
);

CREATE INDEX IF NOT EXISTS idx_csap_school_path ON internship.course_staff_assignment_profiles (school_org_path);
CREATE INDEX IF NOT EXISTS idx_csap_workflow_status ON internship.course_staff_assignment_profiles (workflow_status);
CREATE INDEX IF NOT EXISTS idx_csap_flow_instance ON internship.course_staff_assignment_profiles (flow_instance_id);
CREATE INDEX IF NOT EXISTS idx_csap_school_year
  ON internship.course_staff_assignment_profiles (school_org_path, academic_year);
CREATE INDEX IF NOT EXISTS idx_csap_school_local_id
  ON internship.course_staff_assignment_profiles (school_local_id)
  WHERE BTRIM(school_local_id) <> '';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.school_local_id IS
  'کد مدرسه پرونده تخصیص ساعت در لحظه ذخیره مدیر';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.main_unit_local_id IS
  'MainUnitCode همان مدرسه؛ ضمیمه = مدرسه اصلی، مستقل = برابر school_local_id';

COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_status IS
  'DEPRECATED — unused after region_approved finalize; prefer workflow_status / region_*';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_rejection_reason IS
  'DEPRECATED — legacy HRM path';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_submitted_at IS
  'DEPRECATED — legacy HRM path';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_submitted_by IS
  'DEPRECATED — legacy HRM path';
COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_responded_at IS
  'DEPRECATED — legacy HRM path';

CREATE TABLE IF NOT EXISTS internship.course_staff_assignment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL DEFAULT '',
  from_status TEXT,
  to_status TEXT,
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_csae_profile ON internship.course_staff_assignment_events (profile_id, created_at);

CREATE TABLE IF NOT EXISTS internship.course_staff_approved_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE,
  version INT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by_user_id TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  school_local_id TEXT NOT NULL DEFAULT '',
  main_unit_local_id TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  hour_cap JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, version)
);

CREATE INDEX IF NOT EXISTS idx_csas_profile_version
  ON internship.course_staff_approved_snapshots (profile_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_csas_school_approved
  ON internship.course_staff_approved_snapshots (school_org_path, approved_at DESC);
COMMENT ON COLUMN internship.course_staff_approved_snapshots.school_local_id IS
  'کپی school_local_id پرونده در لحظه تأیید منطقه';
COMMENT ON COLUMN internship.course_staff_approved_snapshots.main_unit_local_id IS
  'کپی main_unit_local_id پرونده در لحظه تأیید منطقه';

COMMENT ON TABLE internship.course_staff_approved_snapshots IS
  'اسنپ‌شات نسخه‌دار تأیید منطقه برای تخصیص ساعت — فقط INSERT؛ نسخهٔ قبلی پاک نمی‌شود';

CREATE TABLE IF NOT EXISTS internship.class_staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  school_org_path TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  personnel_id TEXT NOT NULL,
  workflow_role TEXT NOT NULL,
  personnel_position TEXT NOT NULL DEFAULT '',
  guest_flag BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active',
  classification_slot_active BOOLEAN NOT NULL DEFAULT true,
  replaced_by TEXT NOT NULL DEFAULT '',
  replaced_at TIMESTAMP,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
  employee_id TEXT NOT NULL DEFAULT '',
  org_position_code TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  has_hrm_eblagh BOOLEAN NOT NULL DEFAULT false,
  personnel_source TEXT NOT NULL DEFAULT '',
  staff_origin_kind TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (operational_class_id, personnel_id, workflow_role),
  CONSTRAINT chk_csa_status CHECK (status IN ('active', 'replaced', 'cleared')),
  CONSTRAINT chk_csa_workflow_role CHECK (workflow_role IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT')),
  CONSTRAINT chk_csa_personnel_source CHECK (personnel_source IN ('', 'hrm_eblagh', 'school_personnel_view')),
  CONSTRAINT chk_csa_staff_origin_kind CHECK (staff_origin_kind IN (
    '', 'guest_teacher', 'manual_roster', 'government_hrm', 'nongov_hrm', 'nongov_view'
  ))
);

CREATE INDEX IF NOT EXISTS idx_csa_class ON internship.class_staff_assignments (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_csa_course ON internship.class_staff_assignments (course_permission_id);
CREATE INDEX IF NOT EXISTS idx_csa_personnel
  ON internship.class_staff_assignments (school_org_path, course_permission_id, personnel_id);
CREATE INDEX IF NOT EXISTS idx_csa_class_role_status
  ON internship.class_staff_assignments (operational_class_id, workflow_role, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_personnel_active_classification_slot
  ON internship.class_staff_assignments (personnel_id)
  WHERE status = 'active' AND classification_slot_active = true;
CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_one_active_role_per_class
  ON internship.class_staff_assignments (operational_class_id, workflow_role)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_csa_staff_origin_kind
  ON internship.class_staff_assignments (staff_origin_kind)
  WHERE BTRIM(staff_origin_kind) <> '';
CREATE INDEX IF NOT EXISTS idx_csa_employee_id
  ON internship.class_staff_assignments (employee_id)
  WHERE BTRIM(employee_id) <> '';
COMMENT ON COLUMN internship.class_staff_assignments.employee_id IS
  'کد پرسنلی HRM یا ویو غیردولتی در لحظه تخصیص مربی';
COMMENT ON COLUMN internship.class_staff_assignments.staff_origin_kind IS
  'guest_teacher | manual_roster | government_hrm | nongov_hrm | nongov_view — snapshot تخصیص';

CREATE TABLE IF NOT EXISTS internship.class_staff_assignment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID REFERENCES internship.class_staff_assignments(id) ON DELETE SET NULL,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  workflow_role TEXT NOT NULL DEFAULT '',
  personnel_id TEXT NOT NULL DEFAULT '',
  previous_personnel_id TEXT NOT NULL DEFAULT '',
  actor_user_id TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_csa_evt_class
  ON internship.class_staff_assignment_events (operational_class_id, created_at);
CREATE INDEX IF NOT EXISTS idx_csa_evt_assignment
  ON internship.class_staff_assignment_events (assignment_id, created_at);

CREATE TABLE IF NOT EXISTS internship.course_workshop_supervisor_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_permission_id TEXT NOT NULL,
  school_org_path TEXT NOT NULL DEFAULT '',
  major_group TEXT NOT NULL,
  personnel_id TEXT NOT NULL,
  personnel_position TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (course_permission_id, school_org_path, major_group)
);

CREATE INDEX IF NOT EXISTS idx_cwsa_course
  ON internship.course_workshop_supervisor_assignments (course_permission_id, school_org_path);

CREATE TABLE IF NOT EXISTS internship.course_admin_staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL,
  course_permission_id TEXT NOT NULL,
  school_org_path TEXT NOT NULL DEFAULT '',
  personnel_id TEXT NOT NULL,
  personnel_position TEXT NOT NULL DEFAULT '',
  allocated_hours NUMERIC(10, 2) NOT NULL DEFAULT 0,
  workflow_role TEXT NOT NULL DEFAULT 'ADMINISTRATIVE_AGENT',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (course_permission_id, school_org_path, personnel_id),
  CONSTRAINT chk_casa_status CHECK (status IN ('active', 'removed')),
  CONSTRAINT chk_casa_active_hours CHECK (status <> 'active' OR allocated_hours > 0)
);

CREATE INDEX IF NOT EXISTS idx_casa_course
  ON internship.course_admin_staff_assignments (course_permission_id, school_org_path);
CREATE INDEX IF NOT EXISTS idx_casa_profile
  ON internship.course_admin_staff_assignments (profile_id);
CREATE INDEX IF NOT EXISTS idx_casa_personnel
  ON internship.course_admin_staff_assignments (personnel_id);
CREATE INDEX IF NOT EXISTS idx_casa_school_status
  ON internship.course_admin_staff_assignments (school_org_path, status);

COMMENT ON COLUMN internship.course_admin_staff_assignments.profile_id IS
  'FK to course_staff_assignment_profiles — preferred join for approved-hours export';

-- ─── Grade submission (Appendix 2) — one profile per operational class ───
CREATE TABLE IF NOT EXISTS internship.class_grade_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL UNIQUE REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  school_org_path TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  workflow_status TEXT NOT NULL DEFAULT 'not_started',
  manager_decision TEXT NOT NULL DEFAULT 'none',
  manager_comment TEXT NOT NULL DEFAULT '',
  manager_user_id TEXT,
  manager_decided_at TIMESTAMPTZ,
  student_count SMALLINT NOT NULL DEFAULT 0,
  students_complete_count SMALLINT NOT NULL DEFAULT 0,
  flow_key TEXT,
  flow_instance_id TEXT,
  current_node TEXT,
  flow_business_state TEXT,
  tracking_code TEXT,
  sida_export_status TEXT NOT NULL DEFAULT 'none',
  sida_sent_at TIMESTAMPTZ,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  supervisor_submit_stored TEXT GENERATED ALWAYS AS (extra #>> '{roles,supervisor,submit}') STORED,
  workshop_submit_stored TEXT GENERATED ALWAYS AS (extra #>> '{roles,workshop,submit}') STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cgp_school ON internship.class_grade_profiles (school_org_path);
CREATE INDEX IF NOT EXISTS idx_cgp_workflow ON internship.class_grade_profiles (workflow_status);
CREATE INDEX IF NOT EXISTS idx_cgp_class ON internship.class_grade_profiles (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_cgp_flow ON internship.class_grade_profiles (flow_instance_id)
  WHERE flow_instance_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cgp_course ON internship.class_grade_profiles (course_permission_id, workflow_status);
CREATE INDEX IF NOT EXISTS idx_cgp_supervisor_submit ON internship.class_grade_profiles (supervisor_submit_stored)
  WHERE supervisor_submit_stored = 'submitted';
CREATE INDEX IF NOT EXISTS idx_cgp_manager_decision_pending ON internship.class_grade_profiles (manager_decision)
  WHERE workflow_status = 'pending_manager_review';

CREATE TABLE IF NOT EXISTS internship.class_grade_finalized_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  version INT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by_user_id TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  school_local_id TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  grades JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, version)
);

CREATE INDEX IF NOT EXISTS idx_cgfs_profile_version ON internship.class_grade_finalized_snapshots (profile_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_cgfs_school_approved ON internship.class_grade_finalized_snapshots (school_org_path, approved_at DESC);
COMMENT ON COLUMN internship.class_grade_finalized_snapshots.school_local_id IS
  'کد مدرسه میزبان کلاس در لحظه تأیید مدیر';

CREATE TABLE IF NOT EXISTS internship.class_student_grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  supervisor_tech SMALLINT,
  supervisor_report SMALLINT,
  supervisor_attendance SMALLINT,
  workshop_tech SMALLINT,
  workshop_attendance SMALLINT,
  competency_attained BOOLEAN,
  supervisor_score NUMERIC(5,2),
  workshop_score NUMERIC(5,2),
  continuous_score NUMERIC(5,2),
  final_score NUMERIC(5,2),
  pass_status TEXT,
  target_synced_at TIMESTAMPTZ,
  student_national_id TEXT NOT NULL DEFAULT '',
  sida_school_local_id TEXT NOT NULL DEFAULT '',
  sida_sent_at TIMESTAMPTZ,
  sida_last_error TEXT NOT NULL DEFAULT '',
  sida_response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_csg_profile ON internship.class_student_grades (profile_id);
CREATE INDEX IF NOT EXISTS idx_csg_class_student ON internship.class_student_grades (operational_class_id, student_user_id);
CREATE INDEX IF NOT EXISTS idx_csg_pass ON internship.class_student_grades (operational_class_id, pass_status);
CREATE INDEX IF NOT EXISTS idx_csg_target ON internship.class_student_grades (target_synced_at)
  WHERE target_synced_at IS NOT NULL;
COMMENT ON COLUMN internship.class_student_grades.student_national_id IS
  'کد ملی ایرانی یا شناسه یکتای اتباع برای ارسال به سیدا (StudentId)';
COMMENT ON COLUMN internship.class_student_grades.sida_school_local_id IS
  'SchoolId سیدا: عادی کد کلاس؛ مهمان کد مبدأ';

CREATE TABLE IF NOT EXISTS internship.class_grade_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL DEFAULT '',
  from_status TEXT,
  to_status TEXT,
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cge_profile ON internship.class_grade_events (profile_id, created_at DESC);

-- Course quality surveys (authoritative responses snapshot; no flow)
CREATE TABLE IF NOT EXISTS internship.course_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  operational_class_id UUID NOT NULL,
  course_permission_id TEXT NOT NULL DEFAULT '',
  permission_item_id TEXT NOT NULL DEFAULT '',
  location_registration_id UUID NOT NULL,
  responses JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  voided_at TIMESTAMPTZ,
  voided_by_user_id TEXT NOT NULL DEFAULT '',
  void_reason TEXT NOT NULL DEFAULT ''
);

-- یکتایی فقط روی نظرسنجی معتبر (ردیف voided مانع ثبت مجدد نمی‌شود)
CREATE UNIQUE INDEX IF NOT EXISTS uq_course_surveys_student_permission_live
  ON internship.course_surveys (student_user_id, course_permission_id)
  WHERE voided_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_course_surveys_permission
  ON internship.course_surveys (course_permission_id);
CREATE INDEX IF NOT EXISTS idx_course_surveys_location
  ON internship.course_surveys (location_registration_id);
CREATE INDEX IF NOT EXISTS idx_course_surveys_school
  ON internship.course_surveys (school_org_path);
CREATE INDEX IF NOT EXISTS idx_course_surveys_class
  ON internship.course_surveys (operational_class_id);

-- Guest student membership (host school for internship; origin school remains UPRO)
CREATE TABLE IF NOT EXISTS internship.guest_student_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  origin_school_org_path TEXT NOT NULL,
  origin_school_name TEXT NOT NULL DEFAULT '',
  origin_province_name TEXT NOT NULL DEFAULT '',
  origin_region_name TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL,
  host_school_name TEXT NOT NULL DEFAULT '',
  host_province_name TEXT NOT NULL DEFAULT '',
  host_region_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by_user_id TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by_user_id TEXT,
  end_reason TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gsm_status CHECK (status IN ('active', 'ended')),
  CONSTRAINT chk_gsm_paths_differ CHECK (origin_school_org_path <> host_school_org_path)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gsm_student_year_active
  ON internship.guest_student_memberships (student_user_id, academic_year)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_gsm_host_year_status
  ON internship.guest_student_memberships (host_school_org_path, academic_year, status);
CREATE INDEX IF NOT EXISTS idx_gsm_student_year
  ON internship.guest_student_memberships (student_user_id, academic_year);
CREATE INDEX IF NOT EXISTS idx_gsm_national_year
  ON internship.guest_student_memberships (national_id, academic_year);

ALTER TABLE internship.guest_student_memberships
  ADD COLUMN IF NOT EXISTS end_reason TEXT;

CREATE TABLE IF NOT EXISTS internship.guest_student_membership_events (
  id BIGSERIAL PRIMARY KEY,
  membership_id UUID NOT NULL
    REFERENCES internship.guest_student_memberships (id) ON DELETE RESTRICT,
  student_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  action TEXT NOT NULL,
  status_before TEXT,
  status_after TEXT,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_display_name TEXT NOT NULL DEFAULT '',
  actor_active_role TEXT NOT NULL DEFAULT '',
  actor_org_path TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL DEFAULT '',
  origin_school_org_path TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'api',
  reason TEXT,
  ip TEXT,
  user_agent TEXT,
  request_id TEXT,
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gsme_action CHECK (action IN ('assigned', 'removed', 'meta_updated', 'reactivated', 'backfill')),
  CONSTRAINT chk_gsme_source CHECK (source IN ('manager_ui', 'hq_ui', 'api', 'system', 'backfill'))
);

CREATE INDEX IF NOT EXISTS idx_gsme_membership
  ON internship.guest_student_membership_events (membership_id, created_at);
CREATE INDEX IF NOT EXISTS idx_gsme_student_year
  ON internship.guest_student_membership_events (student_user_id, academic_year, created_at);
CREATE INDEX IF NOT EXISTS idx_gsme_host_action_time
  ON internship.guest_student_membership_events (host_school_org_path, action, created_at);
CREATE INDEX IF NOT EXISTS idx_gsme_actor_time
  ON internship.guest_student_membership_events (actor_user_id, created_at);

DROP TABLE IF EXISTS internship.course_staff_hrm_submissions;

DROP TABLE IF EXISTS internship.sida_majors;

-- ─── هنرآموز/استادکار مهمان (هنرستان مبدأ ≠ هنرستان میزبان) ─────────────
CREATE TABLE IF NOT EXISTS internship.guest_teacher_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personnel_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  educational_role TEXT NOT NULL,
  origin_school_org_path TEXT NOT NULL,
  origin_school_name TEXT NOT NULL DEFAULT '',
  origin_school_local_id TEXT NOT NULL DEFAULT '',
  origin_province_name TEXT NOT NULL DEFAULT '',
  origin_region_name TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL,
  host_school_name TEXT NOT NULL DEFAULT '',
  host_school_local_id TEXT NOT NULL DEFAULT '',
  host_province_name TEXT NOT NULL DEFAULT '',
  host_region_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by_user_id TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by_user_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gtm_status CHECK (status IN ('active', 'ended')),
  CONSTRAINT chk_gtm_role CHECK (educational_role IN ('supervisor', 'workshop_expert')),
  CONSTRAINT chk_gtm_paths_differ CHECK (origin_school_org_path <> host_school_org_path)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gtm_personnel_year_active
  ON internship.guest_teacher_memberships (personnel_user_id, academic_year)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_gtm_host_year_status
  ON internship.guest_teacher_memberships (host_school_org_path, academic_year, status);
CREATE INDEX IF NOT EXISTS idx_gtm_personnel_year
  ON internship.guest_teacher_memberships (personnel_user_id, academic_year);
CREATE INDEX IF NOT EXISTS idx_gtm_national_year
  ON internship.guest_teacher_memberships (national_id, academic_year);

COMMENT ON COLUMN internship.guest_teacher_memberships.origin_school_local_id IS
  'کد مدرسه مبدأ هنرآموز مهمان در لحظه ثبت';
COMMENT ON COLUMN internship.guest_teacher_memberships.host_school_local_id IS
  'کد مدرسه میزبان هنرآموز مهمان در لحظه ثبت';
COMMENT ON COLUMN internship.guest_teacher_memberships.history IS
  'سوابق همین ردیف هنرآموز مهمان: کی، کجا، چه کسی، چه اقدامی.';

-- ─── افزودن دستی نیروی انسانی توسط مدیر ─────────────────────────────────
-- شخص باید در پایگاه اشخاص باشد، ولی به‌خاطر داده ناقص در فهرست این هنرستان دیده نمی‌شود.
CREATE TABLE IF NOT EXISTS internship.manager_granted_cadre_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personnel_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  cadre_kind TEXT NOT NULL,
  educational_role TEXT,
  position_code TEXT NOT NULL DEFAULT '',
  position_label TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by_user_id TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by_user_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mgcm_status CHECK (status IN ('active', 'ended')),
  CONSTRAINT chk_mgcm_kind CHECK (cadre_kind IN ('educational', 'administrative')),
  CONSTRAINT chk_mgcm_kind_role CHECK (
    (cadre_kind = 'educational' AND educational_role IN ('supervisor', 'workshop_expert'))
    OR (cadre_kind = 'administrative' AND educational_role IS NULL)
  )
);

-- یکتایی به تفکیک هنرستان — یک نفر در سال می‌تواند در چند هنرستان دستی اضافه شود
CREATE UNIQUE INDEX IF NOT EXISTS uq_mgcm_personnel_year_host_active
  ON internship.manager_granted_cadre_memberships (personnel_user_id, academic_year, host_school_org_path)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_mgcm_host_year_status
  ON internship.manager_granted_cadre_memberships (host_school_org_path, academic_year, status);
CREATE INDEX IF NOT EXISTS idx_mgcm_national_year
  ON internship.manager_granted_cadre_memberships (national_id, academic_year);

COMMENT ON TABLE internship.manager_granted_cadre_memberships IS
  'افزودن دستی نیروی انسانی هنرستان. شخص باید در پایگاه اشخاص باشد ولی در فهرست این هنرستان دیده نمی‌شود. این ردیف ابلاغ، نقش ورود و دستمزد جدید نمی‌سازد.';
COMMENT ON COLUMN internship.manager_granted_cadre_memberships.position_code IS
  'پستی که مدیر برای نمایش در فهرست همین هنرستان انتخاب کرده است.';
COMMENT ON COLUMN internship.manager_granted_cadre_memberships.history IS
  'سوابق همین ردیف: کی، کجا، چه کسی، چه اقدامی.';

-- ─── سوابق نیروی انسانی (append-only) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS internship.hr_roster_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  domain TEXT NOT NULL,
  event_type TEXT NOT NULL,
  outcome TEXT NOT NULL,
  reason_code TEXT NOT NULL DEFAULT '',
  message_fa TEXT NOT NULL DEFAULT '',
  subject_personnel_id TEXT NOT NULL DEFAULT '',
  subject_national_id TEXT NOT NULL DEFAULT '',
  subject_display_name TEXT NOT NULL DEFAULT '',
  cadre_kind TEXT NOT NULL DEFAULT '',
  position_code TEXT NOT NULL DEFAULT '',
  position_label TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  region_path TEXT NOT NULL DEFAULT '',
  region_name TEXT NOT NULL DEFAULT '',
  province_path TEXT NOT NULL DEFAULT '',
  province_name TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  membership_id UUID,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_active_role TEXT NOT NULL DEFAULT '',
  actor_branch TEXT NOT NULL DEFAULT '',
  actor_org_path TEXT NOT NULL DEFAULT '',
  client_ip TEXT NOT NULL DEFAULT '',
  forwarded_for TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  request_id TEXT NOT NULL DEFAULT '',
  http_method TEXT NOT NULL DEFAULT '',
  http_path TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT chk_hre_outcome CHECK (outcome IN ('success', 'rejected', 'info'))
);

CREATE INDEX IF NOT EXISTS idx_hre_school_time
  ON internship.hr_roster_events (school_org_path, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_subject_time
  ON internship.hr_roster_events (subject_personnel_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_national
  ON internship.hr_roster_events (subject_national_id);
CREATE INDEX IF NOT EXISTS idx_hre_type_time
  ON internship.hr_roster_events (event_type, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_actor_time
  ON internship.hr_roster_events (actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_membership
  ON internship.hr_roster_events (membership_id) WHERE membership_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_hre_domain_time
  ON internship.hr_roster_events (domain, occurred_at DESC);

CREATE OR REPLACE FUNCTION internship.hr_roster_events_block_mutation()
  RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'internship.hr_roster_events is append-only';
END;
$fn$;

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hre_block_update_delete'
      AND tgrelid = 'internship.hr_roster_events'::regclass
  ) THEN
    CREATE TRIGGER trg_hre_block_update_delete
      BEFORE UPDATE OR DELETE ON internship.hr_roster_events
      FOR EACH ROW EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hre_block_truncate'
      AND tgrelid = 'internship.hr_roster_events'::regclass
  ) THEN
    CREATE TRIGGER trg_hre_block_truncate
      BEFORE TRUNCATE ON internship.hr_roster_events
      FOR EACH STATEMENT EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
  END IF;
END
$do$;

COMMENT ON TABLE internship.hr_roster_events IS
  'سوابق نیروی انسانی هنرستان (افزودن دستی و هنرآموز مهمان): چه کسی، کجا، چه زمانی، چه اقدامی. فقط افزودنی است؛ ویرایش و حذف مسدود است.';

-- ─── گواهینامه پایان دوره ─────────────────────────────────────────────────
-- audit صدور در class_grade_events (action = certificate_issued)
CREATE TABLE IF NOT EXISTS internship.student_internship_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id TEXT NOT NULL,
  operational_class_id UUID NOT NULL
    REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL
    REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
  snapshot_version INT NOT NULL DEFAULT 1,
  certificate_number TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  issued_by_user_id TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'issued',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, student_user_id),
  UNIQUE (certificate_number)
);

CREATE INDEX IF NOT EXISTS idx_sic_student
  ON internship.student_internship_certificates (student_user_id);
CREATE INDEX IF NOT EXISTS idx_sic_class
  ON internship.student_internship_certificates (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_sic_school
  ON internship.student_internship_certificates (school_org_path, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_sic_number
  ON internship.student_internship_certificates (certificate_number);

CREATE TABLE IF NOT EXISTS internship.certificate_verification_logs (
  id BIGSERIAL PRIMARY KEY,
  verifier_user_id TEXT NOT NULL,
  verifier_role_scope TEXT NOT NULL DEFAULT '',
  query_type TEXT NOT NULL DEFAULT 'manual',
  certificate_number TEXT,
  qr_payload TEXT,
  result_status TEXT NOT NULL,
  resolved_certificate_id UUID,
  resolved_student_user_id TEXT,
  resolved_operational_class_id UUID,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cvl_verifier
  ON internship.certificate_verification_logs (verifier_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cvl_number
  ON internship.certificate_verification_logs (certificate_number);
