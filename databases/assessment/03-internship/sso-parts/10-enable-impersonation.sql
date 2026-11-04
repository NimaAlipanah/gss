-- فعال‌سازی «ورود نمایشی/جانشینی سشن» برای پایلوت و افزودن internship به اپ‌های پشتیبانی‌شده.
-- اجرا روی دیتابیس SSO:
--   PGPASSWORD='1qaz!QAZ' psql -h localhost -U postgres -d sso -f databases/sso-enable-impersonation-internship.sql
--
-- نکته‌ها:
--  - گیتِ اکتور (کسی که جانشینی را شروع می‌کند) مستقل از اپِ هدف است؛ پس داشتن یکی از
--    branchهای زیر با orgPath موردنیاز کافی است تا بتوان به‌جای کاربر internship وارد شد.
--  - کاربرِ هدف (natcode) باید واقعی باشد و نقش‌های internship را در منبع نقش‌ها (UPRO/IAM) داشته باشد؛
--    مثلا: apps.internship.roles.manager@IR2O2O5O7  (تخصیص نقش توسط شما در IAM انجام می‌شود).
--  - enabled=true یک کلید سراسری است؛ پس از پایان پایلوت می‌توانید آن را false کنید.

BEGIN;

INSERT INTO public.impersonation_config (id, enabled, ttl_minutes, allowed_actor_role_branches, required_actor_org_path)
VALUES (
  1,
  true,
  60,
  '[
    "apps.pre-register.roles.app-manager",
    "apps.internship.roles.app-manager",
    "roles.admin"
  ]'::jsonb,
  'IR2O2'
)
ON CONFLICT (id) DO UPDATE SET
  enabled = true,
  ttl_minutes = GREATEST(public.impersonation_config.ttl_minutes, 60),
  allowed_actor_role_branches = '[
    "apps.pre-register.roles.app-manager",
    "apps.internship.roles.app-manager",
    "roles.admin"
  ]'::jsonb,
  updated_at = NOW();

COMMIT;
