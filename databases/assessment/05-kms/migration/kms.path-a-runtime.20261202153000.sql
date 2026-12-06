-- Path A Runtime cutover columns + review assignments (idempotent; Gate H provisioning only)
-- Never run from service startup.

ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS flow_instance_id TEXT;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS flow_key TEXT;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS ops_reason TEXT;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS needs_reconcile BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS replacement_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS round_snapshot_id UUID;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS correction_deadline_at TIMESTAMPTZ;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS return_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS kms.flow_idempotency (
  key TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.review_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  expert_id UUID REFERENCES kms.users(id),
  seat_index INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE','DONE','EXPIRED','CANCELLED','REPLACED')),
  due_at TIMESTAMPTZ,
  warn1_at TIMESTAMPTZ,
  warn2_at TIMESTAMPTZ,
  warn1_sent_at TIMESTAMPTZ,
  warn2_sent_at TIMESTAMPTZ,
  round_snapshot_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kms_review_assignments_active
  ON kms.review_assignments (knowledge_id, status)
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_kms_knowledge_flow_instance
  ON kms.knowledge (flow_instance_id)
  WHERE flow_instance_id IS NOT NULL AND deleted_at IS NULL;
