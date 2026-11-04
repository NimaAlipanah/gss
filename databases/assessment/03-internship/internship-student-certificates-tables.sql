-- گواهینامه پایان دوره کارورزی — معماری ۲ جدول:
--   1) student_internship_certificates — fact صدور
--   2) certificate_verification_logs — لاگ استعلام QR/کد
-- audit صدور در class_grade_events (action = certificate_issued)
CREATE SCHEMA IF NOT EXISTS internship;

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

-- حذف جدول legacy audit (جایگزین: class_grade_events)
DROP TABLE IF EXISTS internship.student_certificate_events;
