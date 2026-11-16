-- قواعد Gateway برای استعلامات حقوقی (الگو: sso-parts کارورزی).
-- طولانی‌ترین پیشوند برنده است، پس مسیرهای عمومی جدا و طولانی‌تر از پیشوند اصلی‌اند.
--   psql -d sso -f databases/assessment/04-legal-inquiry/02-api-access-rules.sql
--
-- تغییر نسبت به قبل: /auth/login و /auth/captcha عمومی نیستند — هویت فقط از
-- هدرهای Gateway (userFromGatewayHeaders) می‌آید؛ مثل کارورزی.
-- مسیرهای callback فلو از Gateway رد نمی‌شوند (server-to-server).

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/legal-inquiry',
  '*',
  '[
    "apps.legal-inquiry.roles.legal-inquiry:app-manager",
    "apps.legal-inquiry.roles.legal-inquiry:director",
    "apps.legal-inquiry.roles.legal-inquiry:expert",
    "apps.legal-inquiry.roles.legal-inquiry:expert-province",
    "apps.legal-inquiry.roles.legal-inquiry:auditor",
    "apps.legal-inquiry.roles.legal-inquiry:teacher",
    "apps.legal-inquiry.roles.legal-inquiry:public",
    "roles.student",
    "roles.admin"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/legal-inquiry' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "apps.legal-inquiry.roles.legal-inquiry:app-manager",
    "apps.legal-inquiry.roles.legal-inquiry:director",
    "apps.legal-inquiry.roles.legal-inquiry:expert",
    "apps.legal-inquiry.roles.legal-inquiry:expert-province",
    "apps.legal-inquiry.roles.legal-inquiry:auditor",
    "apps.legal-inquiry.roles.legal-inquiry:teacher",
    "apps.legal-inquiry.roles.legal-inquiry:public",
    "roles.student",
    "roles.admin"
  ]'::jsonb,
  is_public = false,
  updated_at = NOW()
WHERE path_prefix = '/api/v1/legal-inquiry' AND method = '*';

-- مسیرهای واقعاً عمومی: بانک پرسش‌ها، رهگیری، سلام سرویس.
-- (لاگین محلی حذف شده است — ورود از Shell/Gateway انجام می‌شود.)
INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT v.path_prefix, v.method, '[]'::jsonb, true, NOW(), NOW()
FROM (
  VALUES
    ('/api/v1/legal-inquiry/faq', 'GET'),
    ('/api/v1/legal-inquiry/track', 'GET'),
    ('/api/v1/legal-inquiry/health', 'GET'),
    ('/api/v1/legal-inquiry/public/files', 'GET')
) AS v(path_prefix, method)
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules r WHERE r.path_prefix = v.path_prefix AND r.method = v.method
);

UPDATE api_access_rules
SET is_public = true, allowed_roles = '[]'::jsonb, updated_at = NOW()
WHERE path_prefix IN (
  '/api/v1/legal-inquiry/faq',
  '/api/v1/legal-inquiry/track',
  '/api/v1/legal-inquiry/health',
  '/api/v1/legal-inquiry/public/files'
);
