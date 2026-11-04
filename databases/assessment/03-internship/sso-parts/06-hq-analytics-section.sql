-- کارورزی — بخش IAM گزارش تحلیلی مجوز (فقط مدیر سیستم ستاد)
-- PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/sso-seed-internship-hq-analytics-section.sql

BEGIN;

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
VALUES
  (
    'internship', 'internship.hq.analytics', '/internship#/workflows/hq-analytics',
    'گزارش تحلیلی مجوز کارآموزی (مدیر سیستم)', 45,
    '["apps.internship.roles.app-manager@IR2O2"]'::jsonb
  )
ON CONFLICT (frontend_slug, section_key) DO UPDATE SET
  path_full = EXCLUDED.path_full,
  label = EXCLUDED.label,
  sort_order = EXCLUDED.sort_order,
  allowed_roles = EXCLUDED.allowed_roles,
  updated_at = NOW();

COMMIT;
