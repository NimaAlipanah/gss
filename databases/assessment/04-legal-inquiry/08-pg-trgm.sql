-- Enable pg_trgm for Persian/substring search GIN on lims.inquiries."searchText".
-- Nest boot also tries this; if the app role lacks CREATE EXTENSION, run as superuser:
--   psql -d campaign_lims -f databases/assessment/04-legal-inquiry/08-pg-trgm.sql
-- Idempotent. Extension is DB-wide; index lives in lims schema.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS inquiries_search_trgm
  ON lims.inquiries USING gin ("searchText" gin_trgm_ops);
