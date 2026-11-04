/** اجازهٔ وضعیت cancelled برای باطل‌سازی نرم تجربه — ردیف پاک نمی‌شود. */
export const WORKPLACE_EXPERIENCE_CANCELLED_STATUS_SQL = `
DO $we_cancelled$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'workplace_experiences_status_chk'
      AND pg_get_constraintdef(oid) LIKE '%cancelled%'
      AND pg_get_constraintdef(oid) LIKE '%withdrawn%'
  ) THEN
    ALTER TABLE internship.workplace_experiences
      DROP CONSTRAINT IF EXISTS workplace_experiences_status_chk;
    ALTER TABLE internship.workplace_experiences
      ADD CONSTRAINT workplace_experiences_status_chk
      CHECK (status IN ('draft', 'pending_review', 'submitted', 'approved', 'rejected', 'withdrawn', 'cancelled'));
  END IF;
END
$we_cancelled$;
`;
