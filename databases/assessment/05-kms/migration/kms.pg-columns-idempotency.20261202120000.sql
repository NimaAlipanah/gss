-- Idempotent: knowledge workflow columns + flow callback idempotency (Gate H provisioning only)
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS correction_deadline_at TIMESTAMPTZ;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS return_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE kms.knowledge ADD COLUMN IF NOT EXISTS flow_instance_id TEXT;

CREATE TABLE IF NOT EXISTS kms.flow_idempotency (
  key TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
