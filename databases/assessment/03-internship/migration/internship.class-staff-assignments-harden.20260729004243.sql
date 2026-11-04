-- Idempotent harden: class_staff_assignments as source of truth for class mentor/workshop
-- - classification_slot_active + unique active slot per personnel
-- - one active assignment per (class, workflow_role)
-- - CHECK on status / workflow_role
-- - replaced_by / replaced_at
-- - assignment events audit table
-- - read index
-- - backfill projection columns on operational_classes

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS classification_slot_active BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS replaced_by TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS replaced_at TIMESTAMP;

UPDATE internship.class_staff_assignments
SET classification_slot_active = (status = 'active')
WHERE classification_slot_active IS DISTINCT FROM (status = 'active');

-- Deduplicate: keep newest active row per (class, role)
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY operational_class_id, workflow_role
      ORDER BY assigned_at DESC NULLS LAST, updated_at DESC NULLS LAST, id
    ) AS rn
  FROM internship.class_staff_assignments
  WHERE status = 'active'
)
UPDATE internship.class_staff_assignments csa
SET
  status = 'replaced',
  classification_slot_active = false,
  updated_at = NOW()
FROM ranked r
WHERE csa.id = r.id
  AND r.rn > 1;

-- Normalize unknown statuses before CHECK
UPDATE internship.class_staff_assignments
SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
WHERE status IS NULL
   OR BTRIM(status) = ''
   OR lower(status) NOT IN ('active', 'replaced', 'cleared');

UPDATE internship.class_staff_assignments
SET status = lower(status)
WHERE status IS DISTINCT FROM lower(status);

UPDATE internship.class_staff_assignments
SET workflow_role = upper(BTRIM(workflow_role))
WHERE workflow_role IS DISTINCT FROM upper(BTRIM(workflow_role));

-- Unknown roles → mark inactive so CHECK can apply (should be rare)
UPDATE internship.class_staff_assignments
SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
WHERE workflow_role NOT IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT');

DO $$
BEGIN
  ALTER TABLE internship.class_staff_assignments
    ADD CONSTRAINT chk_csa_status
    CHECK (status IN ('active', 'replaced', 'cleared'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE internship.class_staff_assignments
    ADD CONSTRAINT chk_csa_workflow_role
    CHECK (workflow_role IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_personnel_active_classification_slot
  ON internship.class_staff_assignments (personnel_id)
  WHERE status = 'active' AND classification_slot_active = true;

CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_one_active_role_per_class
  ON internship.class_staff_assignments (operational_class_id, workflow_role)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_csa_class_role_status
  ON internship.class_staff_assignments (operational_class_id, workflow_role, status);

CREATE TABLE IF NOT EXISTS internship.class_staff_assignment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID REFERENCES internship.class_staff_assignments(id) ON DELETE SET NULL,
  operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  workflow_role TEXT NOT NULL DEFAULT '',
  personnel_id TEXT NOT NULL DEFAULT '',
  previous_personnel_id TEXT NOT NULL DEFAULT '',
  actor_user_id TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_csa_evt_class
  ON internship.class_staff_assignment_events (operational_class_id, created_at);

CREATE INDEX IF NOT EXISTS idx_csa_evt_assignment
  ON internship.class_staff_assignment_events (assignment_id, created_at);

-- Heal projection cache on operational_classes from assignment source of truth
UPDATE internship.operational_classes oc
SET
  supervisor_id = (
    SELECT csa.personnel_id
    FROM internship.class_staff_assignments csa
    WHERE csa.operational_class_id = oc.id
      AND csa.status = 'active'
      AND csa.workflow_role = 'INTERNAL_MENTOR'
    LIMIT 1
  ),
  workshop_expert_id = (
    SELECT csa.personnel_id
    FROM internship.class_staff_assignments csa
    WHERE csa.operational_class_id = oc.id
      AND csa.status = 'active'
      AND csa.workflow_role = 'WORKSHOP_EXPERT'
    LIMIT 1
  ),
  supervisor_assigned_at = CASE
    WHEN EXISTS (
      SELECT 1
      FROM internship.class_staff_assignments csa
      WHERE csa.operational_class_id = oc.id
        AND csa.status = 'active'
        AND csa.workflow_role = 'INTERNAL_MENTOR'
    ) THEN COALESCE(
      oc.supervisor_assigned_at,
      (
        SELECT csa.assigned_at
        FROM internship.class_staff_assignments csa
        WHERE csa.operational_class_id = oc.id
          AND csa.status = 'active'
          AND csa.workflow_role = 'INTERNAL_MENTOR'
        LIMIT 1
      ),
      NOW()
    )
    ELSE NULL
  END,
  updated_at = NOW();
