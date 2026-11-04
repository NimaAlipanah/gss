-- Enrich class_grade_profiles for reporting/monitoring (Appendix 2 grade submission).
-- Idempotent — does NOT touch operational_classes data rows.

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS tracking_code TEXT;

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS course_permission_id TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS manager_decision TEXT NOT NULL DEFAULT 'none';

ALTER TABLE internship.class_grade_profiles
  ADD COLUMN IF NOT EXISTS manager_user_id TEXT;

-- Denormalize course/year from operational_classes (read-only source)
UPDATE internship.class_grade_profiles p
SET
  course_permission_id = COALESCE(NULLIF(BTRIM(oc.course_permission_id), ''), p.course_permission_id, ''),
  academic_year = COALESCE(NULLIF(BTRIM(oc.academic_year), ''), p.academic_year, '')
FROM internship.operational_classes oc
WHERE oc.id = p.operational_class_id
  AND (
    p.course_permission_id = ''
    OR p.academic_year = ''
  );

-- Backfill manager_decision from legacy approved_* / return state
UPDATE internship.class_grade_profiles
SET
  manager_decision = 'approved',
  manager_user_id = COALESCE(manager_user_id, approved_by_user_id),
  manager_decided_at = COALESCE(manager_decided_at, approved_at)
WHERE approved_at IS NOT NULL
  AND manager_decision = 'none';

UPDATE internship.class_grade_profiles
SET manager_decision = 'returned'
WHERE workflow_status IN ('returned_to_supervisor', 'supervisor_returned')
  AND manager_decision = 'none'
  AND BTRIM(COALESCE(manager_comment, '')) <> '';

COMMENT ON COLUMN internship.class_grade_profiles.approved_at IS
  'DEPRECATED — use manager_decision=approved + manager_decided_at + manager_user_id';

COMMENT ON COLUMN internship.class_grade_profiles.approved_by_user_id IS
  'DEPRECATED — use manager_user_id';

CREATE INDEX IF NOT EXISTS idx_cgp_flow
  ON internship.class_grade_profiles (flow_instance_id)
  WHERE flow_instance_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cgp_course
  ON internship.class_grade_profiles (course_permission_id, workflow_status);

CREATE INDEX IF NOT EXISTS idx_csg_pass
  ON internship.class_student_grades (operational_class_id, pass_status);

CREATE INDEX IF NOT EXISTS idx_csg_target
  ON internship.class_student_grades (target_synced_at)
  WHERE target_synced_at IS NOT NULL;
