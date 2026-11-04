-- آینهٔ flow-runtime + snapshot نهایی محل کارورزی — هم‌تراز permit_requests / finalized_registration_targets
-- DB: internship
--   PGPASSWORD=postgres psql -h localhost -U postgres -d internship -f databases/internship-location-registration-flow-mirror.sql

BEGIN;

CREATE SCHEMA IF NOT EXISTS internship;

ALTER TABLE internship.location_registrations
  ADD COLUMN IF NOT EXISTS flow_key TEXT,
  ADD COLUMN IF NOT EXISTS flow_instance_id TEXT,
  ADD COLUMN IF NOT EXISTS current_node TEXT,
  ADD COLUMN IF NOT EXISTS tracking_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_lr_flow_instance_unique
  ON internship.location_registrations (flow_instance_id)
  WHERE flow_instance_id IS NOT NULL AND flow_instance_id <> '';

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

COMMIT;
