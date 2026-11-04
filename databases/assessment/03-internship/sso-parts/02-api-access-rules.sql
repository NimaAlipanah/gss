-- دسترسی Gateway به API سرویس internship — هم‌تراز با pre-register (roles.admin / roles.student عمومی)
-- اجرا روی دیتابیس SSO/IAM:
--   PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/sso-update-api-access-rules-internship.sql

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/internship',
  '*',
  '[
    "admin",
    "roles.admin",
    "roles.student",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/internship' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "roles.admin",
    "roles.student",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/internship';
