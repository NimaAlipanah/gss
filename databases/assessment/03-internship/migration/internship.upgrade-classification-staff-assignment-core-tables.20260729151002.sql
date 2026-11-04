-- Canonical upgrade for old internship DBs.
-- Scope:
-- - operational_classes
-- - class_staff_assignments
-- - course_admin_staff_assignments
-- - course_workshop_supervisor_assignments
-- - course_staff_hrm_submissions (deprecated → drop)
--
-- Also creates supporting tables introduced by the new architecture:
-- - operational_class_events
-- - operational_class_students
-- - course_staff_assignment_profiles
-- - course_staff_assignment_events
-- - class_staff_assignment_events

-- ─────────────────────────────────────────────────────────────────────────────
-- F06 / classification anchor
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS internship.operational_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_org_path TEXT NOT NULL DEFAULT '',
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
  flow_key TEXT,
  flow_instance_id TEXT,
  current_node TEXT,
  tracking_code TEXT,
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  flow_business_state TEXT,
  workshop_expert_id TEXT,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS class_staff_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS supervisor_assigned_at TIMESTAMP;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_key TEXT;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_instance_id TEXT;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS current_node TEXT;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS tracking_code TEXT;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS form_data JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_business_state TEXT;
ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS workshop_expert_id TEXT;

CREATE INDEX IF NOT EXISTS idx_oc_school_path ON internship.operational_classes (school_org_path);
CREATE INDEX IF NOT EXISTS idx_oc_course_perm ON internship.operational_classes (course_permission_id);
CREATE INDEX IF NOT EXISTS idx_oc_class_staff_status ON internship.operational_classes (class_staff_status);
CREATE INDEX IF NOT EXISTS idx_oc_flow_instance ON internship.operational_classes (flow_instance_id);
CREATE INDEX IF NOT EXISTS idx_oc_school_course ON internship.operational_classes (school_org_path, course_permission_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'internship'
      AND table_name = 'operational_classes'
      AND column_name = 'staff_assignment_status'
  ) THEN
    UPDATE internship.operational_classes oc
    SET class_staff_status = CASE
          WHEN oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) <> '' THEN 'supervisor_assigned'
          WHEN oc.staff_assignment_status IN ('class_staff_assigned', 'supervisor_assigned') THEN 'supervisor_assigned'
          WHEN oc.staff_assignment_status = 'complete' THEN 'complete'
          ELSE COALESCE(NULLIF(BTRIM(oc.class_staff_status), ''), 'pending')
        END
    WHERE oc.class_staff_status IS NULL
       OR BTRIM(oc.class_staff_status) = ''
       OR oc.class_staff_status = 'pending';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS internship.operational_class_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL DEFAULT '',
  from_status TEXT,
  to_status TEXT,
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_oce_class
  ON internship.operational_class_events (operational_class_id, created_at);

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

CREATE INDEX IF NOT EXISTS idx_ocs_class
  ON internship.operational_class_students (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_ocs_student
  ON internship.operational_class_students (student_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ocs_student_active
  ON internship.operational_class_students (student_user_id)
  WHERE status = 'active';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'internship'
      AND table_name = 'operational_classes'
      AND column_name = 'student_ids'
  ) THEN
    INSERT INTO internship.operational_class_students (
      operational_class_id, student_user_id, status, assigned_by, assigned_at
    )
    SELECT
      oc.id,
      BTRIM(sid.student_user_id),
      CASE WHEN oc.status = 'archived' THEN 'inactive' ELSE 'active' END,
      COALESCE(NULLIF(BTRIM(oc.created_by), ''), ''),
      COALESCE(oc.updated_at, oc.created_at, NOW())
    FROM internship.operational_classes oc
    CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(oc.student_ids, '[]'::jsonb)) AS sid(student_user_id)
    WHERE BTRIM(sid.student_user_id) <> ''
      AND NOT EXISTS (
        SELECT 1
        FROM internship.operational_class_students s
        WHERE s.operational_class_id = oc.id
          AND s.student_user_id = BTRIM(sid.student_user_id)
      );
  END IF;
END $$;

WITH ranked AS (
  SELECT
    s.id,
    ROW_NUMBER() OVER (
      PARTITION BY s.student_user_id
      ORDER BY
        CASE WHEN oc.status = 'archived' THEN 1 ELSE 0 END ASC,
        oc.updated_at DESC NULLS LAST,
        s.assigned_at DESC NULLS LAST,
        s.id DESC
    ) AS rn
  FROM internship.operational_class_students s
  INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
  WHERE s.status = 'active'
)
UPDATE internship.operational_class_students s
SET status = 'inactive', updated_at = NOW()
FROM ranked r
WHERE s.id = r.id AND r.rn > 1;

UPDATE internship.operational_class_students s
SET status = 'inactive', updated_at = NOW()
FROM internship.operational_classes oc
WHERE s.operational_class_id = oc.id
  AND oc.status = 'archived'
  AND s.status = 'active';

ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS student_ids;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_status;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_draft;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_staff_draft;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assigned_at;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS course_id;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_type;

-- ─────────────────────────────────────────────────────────────────────────────
-- F07 / staff-assignment anchor
-- ─────────────────────────────────────────────────────────────────────────────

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
CREATE INDEX IF NOT EXISTS idx_csap_school_year
  ON internship.course_staff_assignment_profiles (school_org_path, academic_year);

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
      WHEN internship.course_staff_assignment_profiles.workflow_status IN ('not_started', 'eligible')
        THEN 'eligible'
      ELSE internship.course_staff_assignment_profiles.workflow_status
    END,
    updated_at = NOW();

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
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (operational_class_id, personnel_id, workflow_role)
);

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS classification_slot_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS replaced_by TEXT NOT NULL DEFAULT '';
ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS replaced_at TIMESTAMP;

UPDATE internship.class_staff_assignments
SET classification_slot_active = (status = 'active')
WHERE classification_slot_active IS DISTINCT FROM (status = 'active');

WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY operational_class_id, workflow_role
      ORDER BY assigned_at DESC NULLS LAST, updated_at DESC NULLS LAST, id
    ) AS rn
  FROM internship.class_staff_assignments
  WHERE status = 'active'
)
UPDATE internship.class_staff_assignments csa
SET status = 'replaced',
    classification_slot_active = false,
    updated_at = NOW()
FROM ranked r
WHERE csa.id = r.id
  AND r.rn > 1;

UPDATE internship.class_staff_assignments
SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
WHERE status IS NULL
   OR BTRIM(status) = ''
   OR lower(status) NOT IN ('active', 'replaced', 'cleared');

UPDATE internship.class_staff_assignments
SET status = lower(status)
WHERE status IS DISTINCT FROM lower(status);

UPDATE internship.class_staff_assignments
SET workflow_role = upper(BTRIM(workflow_role))
WHERE workflow_role IS DISTINCT FROM upper(BTRIM(workflow_role));

UPDATE internship.class_staff_assignments
SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
WHERE workflow_role NOT IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT');

DO $$
BEGIN
  ALTER TABLE internship.class_staff_assignments
    ADD CONSTRAINT chk_csa_status
    CHECK (status IN ('active', 'replaced', 'cleared'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE internship.class_staff_assignments
    ADD CONSTRAINT chk_csa_workflow_role
    CHECK (workflow_role IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_csa_class
  ON internship.class_staff_assignments (operational_class_id);
CREATE INDEX IF NOT EXISTS idx_csa_course
  ON internship.class_staff_assignments (course_permission_id);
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

UPDATE internship.operational_classes oc
SET supervisor_id = (
      SELECT csa.personnel_id
      FROM internship.class_staff_assignments csa
      WHERE csa.operational_class_id = oc.id
        AND csa.status = 'active'
        AND csa.workflow_role = 'INTERNAL_MENTOR'
      LIMIT 1
    ),
    workshop_expert_id = (
      SELECT csa.personnel_id
      FROM internship.class_staff_assignments csa
      WHERE csa.operational_class_id = oc.id
        AND csa.status = 'active'
        AND csa.workflow_role = 'WORKSHOP_EXPERT'
      LIMIT 1
    ),
    supervisor_assigned_at = CASE
      WHEN EXISTS (
        SELECT 1
        FROM internship.class_staff_assignments csa
        WHERE csa.operational_class_id = oc.id
          AND csa.status = 'active'
          AND csa.workflow_role = 'INTERNAL_MENTOR'
      ) THEN COALESCE(
        oc.supervisor_assigned_at,
        (
          SELECT csa.assigned_at
          FROM internship.class_staff_assignments csa
          WHERE csa.operational_class_id = oc.id
            AND csa.status = 'active'
            AND csa.workflow_role = 'INTERNAL_MENTOR'
          LIMIT 1
        ),
        NOW()
      )
      ELSE NULL
    END,
    updated_at = NOW();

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
  employee_id TEXT NOT NULL DEFAULT '',
  personnel_position TEXT NOT NULL DEFAULT '',
  allocated_hours NUMERIC(10, 2) NOT NULL DEFAULT 0,
  workflow_role TEXT NOT NULL DEFAULT 'ADMINISTRATIVE_AGENT',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (course_permission_id, school_org_path, personnel_id)
);

ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS profile_id UUID
  REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL;
ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS employee_id TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN internship.course_admin_staff_assignments.employee_id IS
  'کد پرسنلی HRM (empt1_employees_id) در زمان تخصیص — برای تطبیق بین‌سامانه‌ای';

UPDATE internship.course_admin_staff_assignments casa
SET profile_id = p.id,
    updated_at = NOW()
FROM internship.course_staff_assignment_profiles p
WHERE casa.profile_id IS NULL
  AND p.course_permission_id = casa.course_permission_id
  AND p.school_org_path = casa.school_org_path;

UPDATE internship.course_admin_staff_assignments
SET status = 'removed', updated_at = NOW()
WHERE status IS NULL
   OR BTRIM(status) = ''
   OR lower(status) NOT IN ('active', 'removed');

UPDATE internship.course_admin_staff_assignments
SET status = lower(status)
WHERE status IS DISTINCT FROM lower(status);

UPDATE internship.course_admin_staff_assignments
SET status = 'removed', updated_at = NOW()
WHERE status = 'active'
  AND (allocated_hours IS NULL OR allocated_hours <= 0);

DO $$
BEGIN
  ALTER TABLE internship.course_admin_staff_assignments
    ADD CONSTRAINT chk_casa_status
    CHECK (status IN ('active', 'removed'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE internship.course_admin_staff_assignments
    ADD CONSTRAINT chk_casa_active_hours
    CHECK (status <> 'active' OR allocated_hours > 0);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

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

-- legacy HRM outbox is no longer part of the architecture
DROP TABLE IF EXISTS internship.course_staff_hrm_submissions;
