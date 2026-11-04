-- internship.internship_workplaces — بانک محل کارورزی (persist از تأیید مدیر)
-- idempotent bootstrap; runtime also calls ensureInternshipWorkplacesTable()

CREATE SCHEMA IF NOT EXISTS internship;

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
