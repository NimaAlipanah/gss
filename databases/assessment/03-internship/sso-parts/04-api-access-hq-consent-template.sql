-- Gateway: دسترسی PUT/DELETE فرم مرجع رضایت‌نامه محل کارورزی
-- مسیر: /api/v1/internship/hq/consent-location-template
--
-- چرا لازم است؟
--   روی برخی محیط‌ها قانون عمومی‌تر /api/v1/internship/hq (یا method=PUT) بدون نقش‌های ستاد
--   باعث 403 «شما دسترسی به این مسیر را ندارید» می‌شود؛ در حالی که GET /config/... مجاز است.
--   این پچ با prefix بلندتر، نقش‌های ستاد/کارورزی را صریح merge می‌کند.
--
-- اجرا روی دیتابیس SSO/IAM:
--   PGPASSWORD=postgres psql -h HOST -U USER -d sso -f databases/sso-update-api-access-rules-internship-hq-consent-template.sql

-- اگر قانون /api/v1/internship/hq از قبل وجود دارد، نقش‌های internship را merge کن
UPDATE api_access_rules r
SET allowed_roles = merged.roles,
    updated_at = NOW()
FROM (
  SELECT jsonb_agg(val ORDER BY val) AS roles
  FROM (
    SELECT DISTINCT val
    FROM (
      SELECT jsonb_array_elements_text(r2.allowed_roles) AS val
      FROM api_access_rules r2
      WHERE r2.path_prefix = '/api/v1/internship/hq' AND r2.method = '*'
      UNION ALL
      SELECT unnest(
        ARRAY[
          'admin',
          'roles.admin',
          'apps.internship.roles.app-manager',
          'apps.internship.roles.hq',
          'apps.internship.roles.region-expert',
          'apps.internship.roles.province-expert'
        ]::text[]
      ) AS val
    ) combined
  ) distinct_vals
) merged
WHERE r.path_prefix = '/api/v1/internship/hq' AND r.method = '*';

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/internship/hq/consent-location-template',
  '*',
  '[
    "admin",
    "roles.admin",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.hq",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1
  FROM api_access_rules
  WHERE path_prefix = '/api/v1/internship/hq/consent-location-template' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "roles.admin",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.hq",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/internship/hq/consent-location-template' AND method = '*';
