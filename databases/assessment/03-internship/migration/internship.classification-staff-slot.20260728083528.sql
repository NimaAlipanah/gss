-- Idempotent: کارشناس کارگاه روی کلاس عملیاتی + اسلات انحصاری تخصیص کلاس‌بندی کارورزی

ALTER TABLE internship.operational_classes
  ADD COLUMN IF NOT EXISTS workshop_expert_id TEXT;

ALTER TABLE internship.class_staff_assignments
  ADD COLUMN IF NOT EXISTS classification_slot_active BOOLEAN NOT NULL DEFAULT true;

UPDATE internship.class_staff_assignments
SET classification_slot_active = (status = 'active')
WHERE classification_slot_active IS DISTINCT FROM (status = 'active');

CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_personnel_active_classification_slot
  ON internship.class_staff_assignments (personnel_id)
  WHERE status = 'active' AND classification_slot_active = true;
