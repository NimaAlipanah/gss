-- Idempotent: سوابق append-only عضویت هنرجوی مهمان + علت پایان عضویت
-- بدون ALTER روی جداول داغ ثبت محل / کلاس

ALTER TABLE internship.guest_student_memberships
  ADD COLUMN IF NOT EXISTS end_reason TEXT;

CREATE TABLE IF NOT EXISTS internship.guest_student_membership_events (
  id BIGSERIAL PRIMARY KEY,
  membership_id UUID NOT NULL
    REFERENCES internship.guest_student_memberships (id) ON DELETE RESTRICT,
  student_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  action TEXT NOT NULL,
  status_before TEXT,
  status_after TEXT,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_display_name TEXT NOT NULL DEFAULT '',
  actor_active_role TEXT NOT NULL DEFAULT '',
  actor_org_path TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL DEFAULT '',
  origin_school_org_path TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'api',
  reason TEXT,
  ip TEXT,
  user_agent TEXT,
  request_id TEXT,
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gsme_action CHECK (action IN ('assigned', 'removed', 'meta_updated', 'reactivated', 'backfill')),
  CONSTRAINT chk_gsme_source CHECK (source IN ('manager_ui', 'hq_ui', 'api', 'system', 'backfill'))
);

CREATE INDEX IF NOT EXISTS idx_gsme_membership
  ON internship.guest_student_membership_events (membership_id, created_at);

CREATE INDEX IF NOT EXISTS idx_gsme_student_year
  ON internship.guest_student_membership_events (student_user_id, academic_year, created_at);

CREATE INDEX IF NOT EXISTS idx_gsme_host_action_time
  ON internship.guest_student_membership_events (host_school_org_path, action, created_at);

CREATE INDEX IF NOT EXISTS idx_gsme_actor_time
  ON internship.guest_student_membership_events (actor_user_id, created_at);

INSERT INTO internship.guest_student_membership_events (
  membership_id, student_user_id, national_id, academic_year,
  action, status_after, actor_user_id,
  host_school_org_path, origin_school_org_path, source, created_at
)
SELECT
  m.id, m.student_user_id, m.national_id, m.academic_year,
  'assigned', 'active', m.assigned_by_user_id,
  m.host_school_org_path, m.origin_school_org_path, 'backfill', m.assigned_at
FROM internship.guest_student_memberships m
WHERE NOT EXISTS (
  SELECT 1 FROM internship.guest_student_membership_events e
  WHERE e.membership_id = m.id AND e.action IN ('assigned', 'backfill')
);
