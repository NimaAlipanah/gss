-- internship.workplace_experiences — حذف نرم هنرجو (withdrawn) + زمان مشاهدهٔ مدیر
-- idempotent
-- هیچ ردیفی نوشته نمی‌شود؛ فقط ستون و قید وضعیت اضافه می‌شود.

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMPTZ;

ALTER TABLE internship.workplace_experiences
  ADD COLUMN IF NOT EXISTS manager_seen_at TIMESTAMPTZ;

DO $we_status_withdrawn$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'workplace_experiences_status_chk'
      AND pg_get_constraintdef(oid) LIKE '%withdrawn%'
      AND pg_get_constraintdef(oid) LIKE '%cancelled%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_status_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_status_chk
      CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected', 'withdrawn', 'cancelled'));
  END IF;
END
$we_status_withdrawn$;
