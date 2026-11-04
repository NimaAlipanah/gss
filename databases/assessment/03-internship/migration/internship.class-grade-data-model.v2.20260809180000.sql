-- Grade data model v2: extra.roles JSONB, GENERATED STORED, finalized snapshots.
-- Idempotent — does NOT touch operational_classes data rows.

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS extra JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS student_count SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS students_complete_count SMALLINT NOT NULL DEFAULT 0;

-- Backfill extra.roles from legacy role columns (when present)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
      AND column_name = 'supervisor_submit_status'
  ) THEN
    UPDATE internship.class_grade_profiles p
    SET extra = jsonb_build_object(
      'roles', jsonb_build_object(
        'supervisor', jsonb_build_object(
          'submit', COALESCE(NULLIF(BTRIM(p.supervisor_submit_status), ''), 'none'),
          'at', p.supervisor_submitted_at,
          'unlocked', COALESCE(p.supervisor_unlocked, false)
        ),
        'workshop', jsonb_build_object(
          'submit', COALESCE(NULLIF(BTRIM(p.workshop_submit_status), ''), 'none'),
          'at', p.workshop_submitted_at,
          'unlocked', COALESCE(p.workshop_unlocked, false)
        )
      ),
      'ui', jsonb_build_object('editMode', false)
    )
    WHERE extra = '{}'::jsonb OR extra IS NULL OR NOT (extra ? 'roles');
  END IF;
END $$;

-- Merge form_data into extra (entryPath / ui) then drop form_data later
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
      AND column_name = 'form_data'
  ) THEN
    UPDATE internship.class_grade_profiles p
    SET extra = COALESCE(p.extra, '{}'::jsonb)
      || CASE WHEN p.form_data ? 'entryPath'
         THEN jsonb_build_object('entryPath', p.form_data->'entryPath') ELSE '{}'::jsonb END
      || CASE WHEN p.form_data ? 'ui'
         THEN jsonb_build_object('ui', p.form_data->'ui') ELSE '{}'::jsonb END
    WHERE p.form_data IS NOT NULL AND p.form_data <> '{}'::jsonb;
  END IF;
END $$;

-- Backfill manager_decision from approved_* if needed
UPDATE internship.class_grade_profiles
SET
  manager_decision = 'approved',
  manager_user_id = COALESCE(manager_user_id, approved_by_user_id),
  manager_decided_at = COALESCE(manager_decided_at, approved_at)
WHERE approved_at IS NOT NULL
  AND manager_decision = 'none';

-- Cache student counts
UPDATE internship.class_grade_profiles p
SET student_count = sub.cnt
FROM (
  SELECT cgp.id AS profile_id, COUNT(s.id)::smallint AS cnt
  FROM internship.class_grade_profiles cgp
  JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
  LEFT JOIN internship.operational_class_students s
    ON s.operational_class_id = oc.id AND s.status = 'active'
  GROUP BY cgp.id
) sub
WHERE p.id = sub.profile_id AND p.student_count = 0;

-- GENERATED STORED for kartabl SQL filters
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
      AND column_name = 'supervisor_submit_stored'
  ) THEN
    ALTER TABLE internship.class_grade_profiles
      ADD COLUMN supervisor_submit_stored TEXT
      GENERATED ALWAYS AS (extra #>> '{roles,supervisor,submit}') STORED;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
      AND column_name = 'workshop_submit_stored'
  ) THEN
    ALTER TABLE internship.class_grade_profiles
      ADD COLUMN workshop_submit_stored TEXT
      GENERATED ALWAYS AS (extra #>> '{roles,workshop,submit}') STORED;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cgp_supervisor_submit
  ON internship.class_grade_profiles (supervisor_submit_stored)
  WHERE supervisor_submit_stored = 'submitted';

CREATE INDEX IF NOT EXISTS idx_cgp_manager_decision_pending
  ON internship.class_grade_profiles (manager_decision)
  WHERE workflow_status = 'pending_manager_review';

CREATE TABLE IF NOT EXISTS internship.class_grade_finalized_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  version INT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by_user_id TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  grades JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, version)
);

CREATE INDEX IF NOT EXISTS idx_cgfs_profile_version
  ON internship.class_grade_finalized_snapshots (profile_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_cgfs_school_approved
  ON internship.class_grade_finalized_snapshots (school_org_path, approved_at DESC);

-- Drop legacy columns after backfill (safe if already dropped)
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS supervisor_submit_status;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS workshop_submit_status;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS supervisor_submitted_at;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS workshop_submitted_at;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS supervisor_unlocked;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS workshop_unlocked;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS approved_at;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS approved_by_user_id;
ALTER TABLE internship.class_grade_profiles DROP COLUMN IF EXISTS form_data;
