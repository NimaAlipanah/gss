-- قواعد Gateway برای استعلامات حقوقی.
-- طولانی‌ترین پیشوند برنده است، پس مسیرهای عمومی جدا و طولانی‌تر از پیشوند اصلی‌اند.
--   psql -d sso -f databases/assessment/04-legal-inquiry/02-api-access-rules.sql

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/legal-inquiry',
  '*',
  '[
    "apps.legal-inquiry.roles.app-manager",
    "apps.legal-inquiry.roles.director",
    "apps.legal-inquiry.roles.expert",
    "apps.legal-inquiry.roles.expert-province",
    "apps.legal-inquiry.roles.auditor",
    "apps.legal-inquiry.roles.teacher",
    "apps.legal-inquiry.roles.public",
    "roles.student"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/legal-inquiry' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "apps.legal-inquiry.roles.app-manager",
    "apps.legal-inquiry.roles.director",
    "apps.legal-inquiry.roles.expert",
    "apps.legal-inquiry.roles.expert-province",
    "apps.legal-inquiry.roles.auditor",
    "apps.legal-inquiry.roles.teacher",
    "apps.legal-inquiry.roles.public",
    "roles.student"
  ]'::jsonb,
    is_public = false,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/legal-inquiry' AND method = '*';

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT v.path_prefix, v.method, '[]'::jsonb, true, NOW(), NOW()
FROM (
  VALUES
    ('/api/v1/legal-inquiry/faq', 'GET'),
    ('/api/v1/legal-inquiry/track', 'GET'),
    ('/api/v1/legal-inquiry/auth/captcha', 'GET'),
    ('/api/v1/legal-inquiry/auth/login', 'POST'),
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
  '/api/v1/legal-inquiry/auth/captcha',
  '/api/v1/legal-inquiry/auth/login',
  '/api/v1/legal-inquiry/health',
  '/api/v1/legal-inquiry/public/files'
);
