-- معماری تخصیص نیرو — F06/F07 جدا
-- F06 subject: oc:{operational_class_id}
-- F07 subject: csp:{course_permission_id}@{school_org_path}
--
-- اجرا (dev):
--   psql $INTERNSHIP_DATABASE_URL -f databases/internship-staff-assignment-architecture-migration.sql
--
-- idempotent — safe to re-run

-- ─── operational_classes: وضعیت نیروی per-class جدا از F07 ───
ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS class_staff_status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS class_staff_draft JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS supervisor_assigned_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_oc_class_staff_status
  ON internship.operational_classes (class_staff_status);

-- مهاجرت یک‌باره از ستون‌های legacy (در صورت وجود داده)
UPDATE internship.operational_classes oc
SET class_staff_status = CASE
      WHEN oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) <> '' THEN 'supervisor_assigned'
      WHEN oc.staff_assignment_status IN ('class_staff_assigned', 'supervisor_assigned') THEN 'supervisor_assigned'
      WHEN oc.staff_assignment_status = 'complete' THEN 'complete'
      ELSE 'pending'
    END
WHERE oc.class_staff_status = 'pending'
  AND (
    (oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) <> '')
    OR oc.staff_assignment_status NOT IN ('pending', '')
  );

UPDATE internship.operational_classes oc
SET class_staff_draft = (
      COALESCE(oc.staff_assignment_draft, '{}'::jsonb)
      - 'adminStaff'
      - 'schoolAdminScope'
      - 'adminStaffScope'
    )
WHERE (oc.class_staff_draft IS NULL OR oc.class_staff_draft = '{}'::jsonb)
  AND oc.staff_assignment_draft IS NOT NULL
  AND oc.staff_assignment_draft <> '{}'::jsonb;

COMMENT ON COLUMN internship.operational_classes.class_staff_status IS
  'F06 per-class: pending|draft|supervisor_assigned|complete — مربی ناظر همان کلاس';

COMMENT ON COLUMN internship.operational_classes.staff_assignment_status IS
  'DEPRECATED — legacy UI mirror؛ از class_staff_status و course_staff_assignment_profiles.workflow_status استفاده کنید';

COMMENT ON COLUMN internship.operational_classes.staff_assignment_draft IS
  'DEPRECATED — admin staff به course_staff_assignment_profiles منتقل شد؛ فقط class-level draft در class_staff_draft';

-- ─── F07 anchor: یک پروفایل per دوره+مدرسه ───
CREATE TABLE IF NOT EXISTS internship.course_staff_assignment_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_permission_id TEXT NOT NULL,
  school_org_path TEXT NOT NULL DEFAULT '',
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

CREATE INDEX IF NOT EXISTS idx_csap_school_path
  ON internship.course_staff_assignment_profiles (school_org_path);

CREATE INDEX IF NOT EXISTS idx_csap_workflow_status
  ON internship.course_staff_assignment_profiles (workflow_status);

CREATE INDEX IF NOT EXISTS idx_csap_flow_instance
  ON internship.course_staff_assignment_profiles (flow_instance_id);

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

CREATE INDEX IF NOT EXISTS idx_csae_profile
  ON internship.course_staff_assignment_events (profile_id, created_at);

ALTER TABLE internship.course_staff_hrm_submissions
  ADD COLUMN IF NOT EXISTS profile_id UUID
  REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL;

COMMENT ON TABLE internship.course_staff_assignment_profiles IS
  'F07 canonical subject — csp:{course_permission_id}@{school_org_path}';

-- backfill profiles از کلاس‌های classification_complete موجود
INSERT INTO internship.course_staff_assignment_profiles (
  course_permission_id, school_org_path, school, province, region,
  academic_year, timing_permission_id, workflow_status
)
SELECT DISTINCT
  oc.course_permission_id,
  oc.school_org_path,
  oc.school,
  oc.province,
  oc.region,
  oc.academic_year,
  oc.timing_permission_id,
  'eligible'
FROM internship.operational_classes oc
WHERE oc.classification_complete = true
  AND oc.status <> 'archived'
  AND BTRIM(oc.course_permission_id) <> ''
  AND BTRIM(oc.school_org_path) <> ''
ON CONFLICT (course_permission_id, school_org_path) DO UPDATE
  SET workflow_status = CASE
        WHEN internship.course_staff_assignment_profiles.workflow_status IN (
          'not_started', 'eligible'
        ) THEN 'eligible'
        ELSE internship.course_staff_assignment_profiles.workflow_status
      END,
      updated_at = NOW();
