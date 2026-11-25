-- Track-by-code = owner-only (align Gateway ACL with BE + FE).
-- BE: AuthGuard + submitterId match (no @Public). Guest → 401; non-owner → 404.
-- FE /track: form only after login.
-- Remove the misleading public GET rule so the parent
-- `/api/v1/legal-inquiry` `*` (auth + roles) wins by longest-prefix fallback.
--
--   psql -d campaign_sso -f databases/assessment/04-legal-inquiry/07-track-owner-only-acl.sql
-- Idempotent: re-run deletes zero rows when already applied.
-- Apply AFTER 02-api-access-rules.sql on fresh installs.

DELETE FROM api_access_rules
WHERE path_prefix = '/api/v1/legal-inquiry/track'
  AND method = 'GET';
