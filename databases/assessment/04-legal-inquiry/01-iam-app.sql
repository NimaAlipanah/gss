-- اپ IAM سامانه استعلامات حقوقی. نام اپ با مسیر محصول یکی است: legal-inquiry.
-- اجرا روی دیتابیس SSO:
--   psql -d sso -f databases/assessment/04-legal-inquiry/01-iam-app.sql
--
-- نقش‌های اپ با الگوی سامانهٔ جدید: apps.<app>.roles.<app>:<role>
-- رشته‌های قدیمی بدون «:» دیگر در این فایل نیستند (اسکیل iam-and-roles).

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'legal-inquiry',
  'استعلامات حقوقی',
  'ثبت، بررسی، تأیید و انتشار استعلام حقوقی',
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
  NOW(),
  NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();
