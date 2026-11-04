-- internship.workplace_experiences — تجربیات هنرجو روی بانک مراکز (با تأیید مدیر)
-- idempotent — created_at/updated_at = هنرجو؛ reviewed_at = آخرین اقدام مدیر

CREATE SCHEMA IF NOT EXISTS internship;

CREATE TABLE IF NOT EXISTS internship.workplace_experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workplace_id UUID NOT NULL REFERENCES internship.internship_workplaces(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  rating INT,
  status TEXT NOT NULL DEFAULT 'draft',
  reviewer_user_id TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT workplace_experiences_status_chk
    CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected')),
  CONSTRAINT workplace_experiences_rating_chk
    CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5))
);

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- ارتقا از نسخهٔ قدیمی با submitted_at
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship'
      AND table_name = 'workplace_experiences'
      AND column_name = 'submitted_at'
  ) THEN
    UPDATE internship.workplace_experiences
    SET reviewed_at = COALESCE(reviewed_at, updated_at)
    WHERE status IN ('approved', 'rejected')
      AND reviewed_at IS NULL;

    UPDATE internship.workplace_experiences
    SET updated_at = COALESCE(submitted_at, created_at)
    WHERE status IN ('pending_review', 'approved', 'rejected')
      AND submitted_at IS NOT NULL;

    ALTER TABLE internship.workplace_experiences DROP COLUMN submitted_at;
  END IF;
END $$;

ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS review_note;
ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS meta;
ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS reviewer_name;
ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS reviewer_role_scope;

DROP INDEX IF EXISTS internship.idx_we_pending_submitted;
DROP INDEX IF EXISTS internship.idx_we_workplace_approved;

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
