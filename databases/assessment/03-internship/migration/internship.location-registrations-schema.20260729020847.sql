-- Idempotent schema for internship location registrations (student wizard + manager review)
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
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lr_school_path ON internship.location_registrations (school_org_path);
CREATE INDEX IF NOT EXISTS idx_lr_status ON internship.location_registrations (status);
CREATE INDEX IF NOT EXISTS idx_lr_student ON internship.location_registrations (student_user_id);
