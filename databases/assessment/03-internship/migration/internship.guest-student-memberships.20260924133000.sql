-- Idempotent: عضویت هنرجوی مهمان برای کارورزی (هنرستان مبدأ ≠ هنرستان میزبان)
-- بدون ALTER روی location_registrations / operational_classes — امن برای محیط زیر بار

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
