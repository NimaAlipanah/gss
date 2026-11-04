-- Gateway: merge نقش‌های کارورزی در قوانین api_access_rules
-- اجرا روی دیتابیس SSO/IAM (bina / test):
--   psql -h HOST -U USER -d sso -f databases/sso-patch-internship-gateway-api-access-merge.sql
--
-- چرا لازم است؟
--   برخی محیط‌ها قانون /api/v1/internship را ندارند یا فقط roles.admin/student دارند.
--   /me/internship نقش apps.internship.roles.* را نشان می‌دهد ولی Gateway 403 می‌دهد.
--
-- پس از اجرا (در صورت نیاز): restart gateway یا صبر برای cache قوانین.

-- نقش‌های استاندارد internship در Gateway
WITH internship_gateway_roles AS (
  SELECT unnest(
    ARRAY[
      'admin',
      'roles.admin',
      'roles.student',
      'apps.internship.roles.app-manager',
      'apps.internship.roles.region-expert',
      'apps.internship.roles.province-expert',
      'apps.internship.roles.hq',
      'apps.internship.roles.supervisor',
      'apps.internship.roles.workshop-expert'
    ]::text[]
  ) AS val
),
-- قانون پایه اگر وجود نداشت
insert_base AS (
  INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
  SELECT
    '/api/v1/internship',
    '*',
  (SELECT jsonb_agg(val ORDER BY val) FROM internship_gateway_roles),
    false,
    NOW(),
    NOW()
  WHERE NOT EXISTS (
    SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/internship' AND method = '*'
  )
  RETURNING 1
)
-- merge در قانون پایه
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
      WHERE r2.path_prefix = '/api/v1/internship' AND r2.method = '*'
      UNION ALL
      SELECT val FROM internship_gateway_roles
    ) combined
  ) distinct_vals
) merged
WHERE r.path_prefix = '/api/v1/internship' AND r.method = '*';

-- merge برای prefixهای رایج محدودکننده (در صورت وجود)
DO $$
DECLARE
  p text;
BEGIN
  FOREACH p IN ARRAY ARRAY[
    '/api/v1/internship/config',
    '/api/v1/internship/hq',
    '/api/v1/internship/consent-location-template'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM api_access_rules WHERE path_prefix = p AND method = '*') THEN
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
            WHERE r2.path_prefix = p AND r2.method = '*'
            UNION ALL
            SELECT unnest(
              ARRAY[
                'admin',
                'roles.admin',
                'roles.student',
                'apps.internship.roles.app-manager',
                'apps.internship.roles.region-expert',
                'apps.internship.roles.province-expert',
                'apps.internship.roles.hq',
                'apps.internship.roles.supervisor',
                'apps.internship.roles.workshop-expert'
              ]::text[]
            ) AS val
          ) combined
        ) distinct_vals
      ) merged
      WHERE r.path_prefix = p AND r.method = '*';
    END IF;
  END LOOP;
END $$;

-- قانون صریح ذخیرهٔ فرم رضایت‌نامه (مسیر ریشه — POST/PUT)
INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/internship/consent-location-template',
  '*',
  '[
    "admin",
    "roles.admin",
    "roles.student",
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
  WHERE path_prefix = '/api/v1/internship/consent-location-template' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "roles.admin",
    "roles.student",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.hq",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/internship/consent-location-template' AND method = '*';
