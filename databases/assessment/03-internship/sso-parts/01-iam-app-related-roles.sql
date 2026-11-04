-- اپ IAM برای سامانه کارورزی و کارآموزی (internship)
-- اجرا روی دیتابیس SSO/IAM:
--   PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/sso-update-iam-app-internship-related-roles.sql
--
-- نکته‌ها (هم‌تراز با pre-register):
--  - نام اپ = 'internship' و باید با APP_NAME میکروفرانت (src/env.ts و api/config.ts) یکی باشد.
--  - نقش‌های قابل‌نمایش در /me/internship از related_roles + فیلتر SSO فیلتر می‌شوند.
--  - roles.admin و roles.student نقش‌های عمومی UPRO هستند؛ نیازی به اعطای apps.internship.roles.manager/student نیست:
--      * مدیر مدرسه: roles.admin@<orgPath مدرسه> — از upro.person_organ_profiles + meta سال جاری (status=1)
--      * هنرجو: roles.student@<orgPath مدرسه> — همان منبع UPRO/base-entity
--  - نقش‌های کارشناسی/ستاد اپ (apps.internship.roles.*) در IAM تخصیص داده می‌شوند.
--  - مربی ناظر و کارشناس کارگاه فقط در سطح مدرسه و توسط مدیر هنرستان (صفحه hr) اعطا می‌شوند.
--  - نگاشت نقش → پروتوتایپ (۷ نقش عکس ورود یک‌کلیکی):
--      roles.student                         → student (هنرجو)
--      roles.admin @ school                  → manager (مدیر هنرستان)
--      apps.internship.roles.supervisor      → supervisor (مربی ناظر)
--      apps.internship.roles.workshop-expert → workshop_expert (کارشناس کارگاه)
--      apps.internship.roles.region-expert   → region_expert (کارشناس منطقه)
--      apps.internship.roles.province-expert → province_expert (کارشناس استان)
--      apps.internship.roles.hq              → hq (کارشناس ستاد)

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'internship',
  'کارورزی و کارآموزی',
  'سامانه کارورزی و کارآموزی — فرآیند کسب مجوز زمان‌بندی و گردش‌کار تایید',
  '[
    "apps.internship.roles.app-manager",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert",
    "roles.admin",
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
