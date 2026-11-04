-- بخش فرانت «ورود نمایشی (پایلوت)» برای مدیر اپ کارورزی — هم‌تراز با پیش‌ثبت‌نام.
-- اجرا روی SSO:
--   PGPASSWORD='1qaz!QAZ' psql -h localhost -U postgres -d sso -f databases/sso-seed-internship-hq-impersonate-section.sql

BEGIN;

INSERT INTO public.frontend_access_sections (
  frontend_slug,
  section_key,
  path_full,
  label,
  sort_order,
  allowed_roles
)
VALUES (
  'internship',
  'internship.hq.impersonate',
  '/internship#/workflows/hq-impersonate',
  'ورود نمایشی (پایلوت)',
  705,
  '["apps.internship.roles.app-manager@*"]'::jsonb
)
ON CONFLICT (frontend_slug, section_key) DO UPDATE SET
  path_full = EXCLUDED.path_full,
  label = EXCLUDED.label,
  sort_order = EXCLUDED.sort_order,
  allowed_roles = EXCLUDED.allowed_roles,
  updated_at = CURRENT_TIMESTAMP;

COMMIT;
