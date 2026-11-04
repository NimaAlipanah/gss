-- SSO: بخش منوی گزارشات روزانه برای مدیر هنرستان (idempotent)
-- اجرا روی دیتابیس SSO:
--   PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/internship-sso-manager-daily-reports-section.sql

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
VALUES (
  'internship',
  'internship.manager.reports-review',
  '/internship#/reports-review',
  'گزارشات روزانه هنرجویان',
  265,
  '["roles.admin@*"]'::jsonb
)
ON CONFLICT (frontend_slug, section_key) DO UPDATE SET
  path_full = EXCLUDED.path_full,
  label = EXCLUDED.label,
  sort_order = EXCLUDED.sort_order,
  allowed_roles = EXCLUDED.allowed_roles,
  updated_at = NOW();
