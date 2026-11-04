-- Course quality surveys (authoritative responses snapshot; no flow)
-- idempotent

CREATE SCHEMA IF NOT EXISTS internship;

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
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_course_surveys_student_permission
  ON internship.course_surveys (student_user_id, course_permission_id);

CREATE INDEX IF NOT EXISTS idx_course_surveys_permission
  ON internship.course_surveys (course_permission_id);

CREATE INDEX IF NOT EXISTS idx_course_surveys_location
  ON internship.course_surveys (location_registration_id);

CREATE INDEX IF NOT EXISTS idx_course_surveys_school
  ON internship.course_surveys (school_org_path);

CREATE INDEX IF NOT EXISTS idx_course_surveys_class
  ON internship.course_surveys (operational_class_id);
