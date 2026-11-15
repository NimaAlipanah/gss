-- اپ IAM سامانه استعلامات حقوقی. نام اپ با مسیر محصول یکی است: legal-inquiry.
-- اجرا روی دیتابیس SSO:
--   psql -d sso -f databases/assessment/04-legal-inquiry/01-iam-app.sql

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'legal-inquiry',
  'استعلامات حقوقی',
  'ثبت، بررسی، تأیید و انتشار استعلام حقوقی',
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
  NOW(),
  NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();
