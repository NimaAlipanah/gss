-- افزودن نقش‌های staff کارورزی به قوانین دسترسی Gateway برای base-entity
-- صفحه «مدیریت کاربران (استان)» (workflows/hq-users) برای تخصیص نقش در UPRO از
--   GET/POST /api/v1/base-entity/organs/* ، /persons و /profiles استفاده می‌کند.
-- بدون این پچ، کارشناس استان/منطقه ممکن است GETها را ببیند (استثنای roles.student برای
--   برخی مسیرها) ولی POST /profiles با 403 «شما دسترسی به این مسیر را ندارید» رد شود.
--
-- اجرا روی دیتابیس SSO/IAM:
--   PGPASSWORD=postgres psql -h HOST -U USER -d sso -f databases/sso-add-internship-staff-to-base-entity-api-access-rules.sql

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/base-entity', '*',
  '[
    "apps.internship.roles.app-manager",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert"
  ]'::jsonb,
  false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/base-entity' AND method = '*'
);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.app-manager"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.app-manager"]'::jsonb);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.province-expert"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.province-expert"]'::jsonb);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.region-expert"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.region-expert"]'::jsonb);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.hq"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.hq"]'::jsonb);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.supervisor"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.supervisor"]'::jsonb);

UPDATE api_access_rules
SET
  allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["apps.internship.roles.workshop-expert"]'::jsonb,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity'
  AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["apps.internship.roles.workshop-expert"]'::jsonb);
