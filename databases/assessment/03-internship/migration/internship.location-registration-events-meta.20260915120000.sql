-- ویرایش محل پس از تأیید: بایگانی before/after در event.meta
-- Idempotent — فقط ستون meta روی location_registration_events

ALTER TABLE internship.location_registration_events
  ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb;
