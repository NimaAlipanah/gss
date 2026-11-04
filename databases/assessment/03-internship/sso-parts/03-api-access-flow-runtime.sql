-- افزودن نقش‌های internship به دسترسی Gateway برای flow-runtime
-- (خواندن form specهای بررسی: internship.region/province/hq-expert.review.form.v1)
--
-- اجرا روی دیتابیس SSO/IAM:
--   psql -h HOST -U USER -d sso -f databases/sso-update-api-access-rules-internship-flow-runtime.sql
--
-- این پچ نقش‌های موجود flow-runtime را حذف نمی‌کند — فقط merge می‌کند.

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
      WHERE r2.path_prefix = '/api/v1/flow-runtime' AND r2.method = '*'
      UNION ALL
      SELECT unnest(
        ARRAY[
          'apps.internship.roles.app-manager',
          'apps.internship.roles.region-expert',
          'apps.internship.roles.province-expert',
          'apps.internship.roles.hq',
          'apps.internship.roles.supervisor',
          'apps.internship.roles.workshop-expert',
          'roles.admin',
          'roles.student'
        ]::text[]
      ) AS val
    ) combined
  ) distinct_vals
) merged
WHERE r.path_prefix = '/api/v1/flow-runtime' AND r.method = '*';

-- اگر ردیف flow-runtime اصلاً وجود نداشت:
INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/flow-runtime',
  '*',
  '[
    "admin",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert",
    "roles.admin",
    "roles.student"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/flow-runtime' AND method = '*'
);
