-- kms.initial.20261202091500.sql — idempotent initial schema (Gate H provisioning only)
-- KMS product schema (Gate H: applied by provisioning, never by service startup)
CREATE SCHEMA IF NOT EXISTS kms;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE kms.knowledge_status AS ENUM (
    'DRAFT','PENDING_BRANCH','UNDER_REVIEW','RETURNED','RE_REVIEW','REJECTED',
    'PENDING_MERGE','MERGED','PUBLISHED','EXPIRING','REVIEWING','ARCHIVED','BLOCKED',
    'RETURN_DEADLINE_EXPIRED','AUTO_REJECTED','AUTO_BLOCKED_REPORTS','COMMERCIAL_PENDING'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS kms.knowledge_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  default_expiry_period TEXT,
  archive_policy TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.knowledge_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES kms.knowledge_branches(id),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','proposed','rejected')),
  proposer_id UUID,
  decision_by UUID,
  decision_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  national_id TEXT,
  full_name TEXT,
  organization_path TEXT,
  role_set JSONB NOT NULL DEFAULT '[]'::jsonb,
  hrm_employment_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.knowledge (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  summary TEXT,
  body TEXT NOT NULL,
  type_id UUID REFERENCES kms.knowledge_types(id),
  area_id UUID,
  branch_id UUID REFERENCES kms.knowledge_branches(id),
  status kms.knowledge_status NOT NULL DEFAULT 'DRAFT',
  version INTEGER NOT NULL DEFAULT 1,
  expiry_date DATE,
  final_score NUMERIC,
  created_by UUID REFERENCES kms.users(id),
  organization_level TEXT,
  organ_path TEXT,
  is_commercial BOOLEAN NOT NULL DEFAULT FALSE,
  search_vector tsvector,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.attached_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID REFERENCES kms.knowledge(id),
  storage_key TEXT NOT NULL,
  file_name TEXT,
  mime_type TEXT,
  purpose TEXT,
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  reviewer_id UUID NOT NULL REFERENCES kms.users(id),
  decision TEXT CHECK (decision IN ('approve','reject','return','propose_merge')),
  score NUMERIC,
  reason TEXT,
  decision_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  body TEXT NOT NULL,
  attached_doc UUID REFERENCES kms.attached_files(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by UUID,
  reviewed_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.rating_reasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  score_range TEXT,
  reason_text TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kms.user_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  score NUMERIC NOT NULL,
  rating_reason_id UUID REFERENCES kms.rating_reasons(id),
  rated_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (knowledge_id, user_id)
);

CREATE TABLE IF NOT EXISTS kms.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  reporter_id UUID NOT NULL REFERENCES kms.users(id),
  reason TEXT NOT NULL,
  decision TEXT CHECK (decision IN ('approve','reject')),
  decision_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.knowledge_merges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  target_knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  decided_by UUID,
  decision_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  operation TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trace_id TEXT
);

CREATE TABLE IF NOT EXISTS kms.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  layer TEXT NOT NULL CHECK (layer IN ('L1','L2','L3','L4')),
  value JSONB NOT NULL,
  value_type TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  last_modified_by UUID,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  organ_path TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (key, layer, organ_path)
);

CREATE TABLE IF NOT EXISTS kms.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  knowledge_id UUID REFERENCES kms.knowledge(id),
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'internal' CHECK (channel IN ('internal','messenger')),
  status TEXT NOT NULL DEFAULT 'pending',
  sent_date TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.migration_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT NOT NULL,
  target_knowledge_id UUID REFERENCES kms.knowledge(id),
  status TEXT NOT NULL CHECK (status IN ('success','partial','failed')),
  error_reason TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.incentive_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  destination_system TEXT,
  payload JSONB,
  status TEXT NOT NULL DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.expert_workload_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id UUID NOT NULL REFERENCES kms.users(id),
  area_id UUID,
  max_open_items INTEGER NOT NULL DEFAULT 10,
  current_open_items INTEGER NOT NULL DEFAULT 0,
  routing_priority INTEGER NOT NULL DEFAULT 100,
  UNIQUE (expert_id, area_id)
);

CREATE TABLE IF NOT EXISTS kms.correction_deadlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  return_count INTEGER NOT NULL DEFAULT 0,
  deadline_at TIMESTAMPTZ,
  reminder_sent_at TIMESTAMPTZ,
  auto_decision_status TEXT,
  UNIQUE (knowledge_id)
);

CREATE TABLE IF NOT EXISTS kms.report_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  open_report_count INTEGER NOT NULL DEFAULT 0,
  threshold INTEGER NOT NULL DEFAULT 3,
  sla_due_at TIMESTAMPTZ,
  auto_blocked_at TIMESTAMPTZ,
  UNIQUE (knowledge_id)
);

CREATE TABLE IF NOT EXISTS kms.comment_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES kms.comments(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like','dislike')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (comment_id, user_id)
);

CREATE TABLE IF NOT EXISTS kms.expert_training_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_id UUID REFERENCES kms.attached_files(id),
  area_id UUID,
  knowledge_type_id UUID REFERENCES kms.knowledge_types(id),
  role_scope TEXT,
  version TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','inactive','archived','soft_deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.group_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  participant_type TEXT NOT NULL CHECK (participant_type IN ('teacher','student')),
  inquiry_source TEXT,
  validation_status TEXT,
  confirmed_by UUID,
  national_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.feature_flags (
  key TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.messenger_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES kms.notifications(id),
  channel TEXT NOT NULL DEFAULT 'bale',
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_knowledge_status ON kms.knowledge(status);
CREATE INDEX IF NOT EXISTS idx_knowledge_organ_path ON kms.knowledge(organ_path);
CREATE INDEX IF NOT EXISTS idx_knowledge_created_by ON kms.knowledge(created_by);
CREATE INDEX IF NOT EXISTS idx_knowledge_search_vector ON kms.knowledge USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_reviews_knowledge ON kms.reviews(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_comments_knowledge ON kms.comments(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_knowledge ON kms.content_reports(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON kms.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON kms.audit_logs(entity_type, entity_id);

CREATE OR REPLACE FUNCTION kms.knowledge_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.summary, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.body, '')), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_knowledge_search_vector ON kms.knowledge;
CREATE TRIGGER trg_knowledge_search_vector
BEFORE INSERT OR UPDATE OF title, summary, body ON kms.knowledge
FOR EACH ROW EXECUTE FUNCTION kms.knowledge_search_vector_update();

INSERT INTO kms.feature_flags (key, enabled) VALUES
  ('kms.org-levels.enabled', FALSE),
  ('kms.commercial.enabled', FALSE),
  ('kms.incentives.enabled', FALSE),
  ('kms.external-harvest.enabled', FALSE),
  ('kms.messenger.bale.enabled', FALSE)
ON CONFLICT (key) DO NOTHING;
