-- Idempotent harden: course_admin_staff_assignments for F07 export readiness
-- - profile_id FK + backfill from (course_permission_id, school_org_path)
-- - CHECK on status / active allocated_hours
-- - report indexes
-- - COMMENT deprecate HRM columns / submissions table (history retained)
--
-- اجرا (dev):
--   psql $INTERNSHIP_DATABASE_URL -f databases/internship-admin-staff-assignments-harden.sql

ALTER TABLE internship.course_admin_staff_assignments
  ADD COLUMN IF NOT EXISTS profile_id UUID
  REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL;

UPDATE internship.course_admin_staff_assignments casa
SET profile_id = p.id, updated_at = NOW()
FROM internship.course_staff_assignment_profiles p
WHERE casa.profile_id IS NULL
  AND p.course_permission_id = casa.course_permission_id
  AND p.school_org_path = casa.school_org_path;

-- Normalize unknown statuses before CHECK
UPDATE internship.course_admin_staff_assignments
SET status = 'removed', updated_at = NOW()
WHERE status IS NULL
   OR BTRIM(status) = ''
   OR lower(status) NOT IN ('active', 'removed');

UPDATE internship.course_admin_staff_assignments
SET status = lower(status)
WHERE status IS DISTINCT FROM lower(status);

-- Active lines must have positive hours before CHECK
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

CREATE INDEX IF NOT EXISTS idx_casa_profile
  ON internship.course_admin_staff_assignments (profile_id);

CREATE INDEX IF NOT EXISTS idx_casa_personnel
  ON internship.course_admin_staff_assignments (personnel_id);

CREATE INDEX IF NOT EXISTS idx_casa_school_status
  ON internship.course_admin_staff_assignments (school_org_path, status);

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

COMMENT ON COLUMN internship.course_admin_staff_assignments.profile_id IS
  'FK to course_staff_assignment_profiles — preferred join for approved-hours export';
