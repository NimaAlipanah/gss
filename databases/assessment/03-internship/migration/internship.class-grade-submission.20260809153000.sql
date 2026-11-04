-- Grade submission (Appendix 2) — one profile per operational class.

CREATE TABLE IF NOT EXISTS internship.class_grade_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL UNIQUE REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  school_org_path TEXT NOT NULL DEFAULT '',
  workflow_status TEXT NOT NULL DEFAULT 'not_started',
  supervisor_submit_status TEXT NOT NULL DEFAULT 'none',
  workshop_submit_status TEXT NOT NULL DEFAULT 'none',
  supervisor_submitted_at TIMESTAMPTZ,
  workshop_submitted_at TIMESTAMPTZ,
  supervisor_unlocked BOOLEAN NOT NULL DEFAULT false,
  workshop_unlocked BOOLEAN NOT NULL DEFAULT false,
  manager_comment TEXT NOT NULL DEFAULT '',
  manager_decided_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by_user_id TEXT,
  flow_key TEXT,
  flow_instance_id TEXT,
  current_node TEXT,
  flow_business_state TEXT,
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cgp_school
  ON internship.class_grade_profiles (school_org_path);
CREATE INDEX IF NOT EXISTS idx_cgp_workflow
  ON internship.class_grade_profiles (workflow_status);
CREATE INDEX IF NOT EXISTS idx_cgp_class
  ON internship.class_grade_profiles (operational_class_id);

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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_csg_profile
  ON internship.class_student_grades (profile_id);
CREATE INDEX IF NOT EXISTS idx_csg_class_student
  ON internship.class_student_grades (operational_class_id, student_user_id);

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

CREATE INDEX IF NOT EXISTS idx_cge_profile
  ON internship.class_grade_events (profile_id, created_at DESC);
