-- استعلامات حقوقی — نام نقش‌ها + بخش‌های دسترسی فرانت (IAM)
-- الگو: databases/assessment/03-internship/sso-parts/05-role-names-and-shell-sections.sql
-- اجرا روی دیتابیس SSO/IAM:
--   psql -d sso -f databases/assessment/04-legal-inquiry/05-role-names-and-shell-sections.sql
--
-- نقش‌های سامانه (الگوی جدید UPRO):
--   کاربر عمومی        → apps.legal-inquiry.roles.legal-inquiry:public@IR2O2
--   معلم/مربی          → apps.legal-inquiry.roles.legal-inquiry:teacher@<مدرسه>
--   کارشناس حقوقی      → apps.legal-inquiry.roles.legal-inquiry:expert@IR2O2 (ستاد) یا @<استان>
--   کارشناس استانی     → apps.legal-inquiry.roles.legal-inquiry:expert-province@<استان>
--   مدیرکل             → apps.legal-inquiry.roles.legal-inquiry:director@IR2O2
--   ممیز (فقط‌خواندنی) → apps.legal-inquiry.roles.legal-inquiry:auditor@IR2O2
--   مدیر اپ            → apps.legal-inquiry.roles.legal-inquiry:app-manager@IR2O2
--   هنرجو              → roles.student (UPRO عمومی)
--   مدیر عمومی         → roles.admin (UPRO عمومی)

BEGIN;

-- ── ۱) نام نقش‌ها (iam_role_names) ────────────────────────────────────────
INSERT INTO public.iam_role_names (name, title, description, created_at, updated_at)
VALUES
  (
    'legal-inquiry:app-manager',
    'مدیر اپ — استعلامات حقوقی',
    'مدیریت سامانه، تنظیمات، دسترسی نقش‌ها و گزارش‌های ستاد',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:director',
    'مدیرکل — استعلامات حقوقی',
    'تصمیم نهایی استعلام، امضای پاسخ، انتخاب انتشار در بانک پرسش‌ها (ستاد)',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:expert',
    'کارشناس حقوقی — استعلامات حقوقی',
    'بررسی و پاسخ استعلام — سطح ستاد یا استان (orgPath)',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:expert-province',
    'کارشناس حقوقی استان — استعلامات حقوقی',
    'بررسی استعلام در قلمرو استان (orgPath سطح استان)',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:auditor',
    'ممیز — استعلامات حقوقی',
    'دسترسی فقط‌خواندنی برای ممیزی و پایش',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:teacher',
    'معلم — استعلامات حقوقی',
    'ثبت استعلام و پیگیری پاسخ',
    NOW(), NOW()
  ),
  (
    'legal-inquiry:public',
    'کاربر عمومی — استعلامات حقوقی',
    'ثبت استعلام عمومی و رهگیری',
    NOW(), NOW()
  )
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  updated_at = EXCLUDED.updated_at;

-- ── ۲) بخش‌های دسترسی فرانت (frontend_slug = legal-inquiry) ───────────────
-- path_full با مسیر App Router میکروفرانت (app/…) هم‌خوان است.

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
VALUES
  -- پوستهٔ اپ — همهٔ نقش‌های مجاز
  (
    'legal-inquiry', 'legal-inquiry.shell', '/legal-inquiry',
    'پوستهٔ سامانه استعلامات حقوقی', 10,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:public@*",
      "apps.legal-inquiry.roles.legal-inquiry:teacher@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@*",
      "apps.legal-inquiry.roles.legal-inquiry:director@*",
      "apps.legal-inquiry.roles.legal-inquiry:auditor@*",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "roles.student@*",
      "roles.admin@*"
    ]'::jsonb
  ),

  -- ── کاربر عمومی / معلم — ثبت و پیگیری ──
  (
    'legal-inquiry', 'legal-inquiry.public.new', '/legal-inquiry/(panel)/inquiries/new',
    'ثبت استعلام جدید', 100,
    '["apps.legal-inquiry.roles.legal-inquiry:public@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.public.my', '/legal-inquiry/(panel)/my/inquiries',
    'استعلام‌های من', 110,
    '["apps.legal-inquiry.roles.legal-inquiry:public@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.public.track', '/legal-inquiry/track',
    'رهگیری استعلام', 120,
    '["apps.legal-inquiry.roles.legal-inquiry:public@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.public.bank', '/legal-inquiry/bank',
    'بانک پرسش‌ها', 130,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:public@*",
      "apps.legal-inquiry.roles.legal-inquiry:teacher@*"
    ]'::jsonb
  ),

  -- ── کارشناس حقوقی (ستاد / استان) ──
  (
    'legal-inquiry', 'legal-inquiry.expert.inbox', '/legal-inquiry/(panel)/expert/inbox',
    'کارتابل کارشناس', 200,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.expert.new', '/legal-inquiry/(panel)/expert/inquiries/new',
    'ثبت استعلام F01', 210,
    '["apps.legal-inquiry.roles.legal-inquiry:expert@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.expert.categories', '/legal-inquiry/(panel)/expert/categories',
    'مدیریت دسته‌بندی‌ها', 220,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.expert.comments', '/legal-inquiry/(panel)/expert/comments',
    'بازبینی نظرها', 230,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@*"
    ]'::jsonb
  ),

  -- ── مدیرکل ──
  (
    'legal-inquiry', 'legal-inquiry.manager.inbox', '/legal-inquiry/(panel)/manager/inbox',
    'کارتابل تأیید مدیرکل', 300,
    '["apps.legal-inquiry.roles.legal-inquiry:director@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.manager.comments', '/legal-inquiry/(panel)/manager/comments',
    'بازبینی نظرها (مدیرکل)', 310,
    '["apps.legal-inquiry.roles.legal-inquiry:director@*"]'::jsonb
  ),

  -- ── مدیر اپ / گزارش‌ها / ممیزی ──
  (
    'legal-inquiry', 'legal-inquiry.admin.reports', '/legal-inquiry/(panel)/reports',
    'گزارش‌ها', 400,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:director@*",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "apps.legal-inquiry.roles.legal-inquiry:auditor@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.admin.users', '/legal-inquiry/(panel)/admin/users',
    'مدیریت کاربران', 410,
    '["apps.legal-inquiry.roles.legal-inquiry:app-manager@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.admin.audit', '/legal-inquiry/(panel)/admin/audit',
    'ممیزی سیستم', 420,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "apps.legal-inquiry.roles.legal-inquiry:auditor@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.admin.pargar', '/legal-inquiry/(panel)/admin/pargar',
    'نامه‌های پرگار', 430,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.admin.settings', '/legal-inquiry/(panel)/admin/settings',
    'تنظیمات سامانه', 440,
    '["apps.legal-inquiry.roles.legal-inquiry:app-manager@*"]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.admin.health', '/legal-inquiry/(panel)/admin/health',
    'سلامت سرویس', 450,
    '["apps.legal-inquiry.roles.legal-inquiry:app-manager@*"]'::jsonb
  ),

  -- ── اعلان‌ها (مشترک) ──
  (
    'legal-inquiry', 'legal-inquiry.shared.notifications', '/legal-inquiry/(panel)/notifications',
    'اعلان‌ها', 800,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:public@*",
      "apps.legal-inquiry.roles.legal-inquiry:teacher@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@*",
      "apps.legal-inquiry.roles.legal-inquiry:director@*",
      "apps.legal-inquiry.roles.legal-inquiry:auditor@*",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "roles.student@*",
      "roles.admin@*"
    ]'::jsonb
  ),
  (
    'legal-inquiry', 'legal-inquiry.shared.dashboard', '/legal-inquiry/(panel)/dashboard',
    'داشبورد', 810,
    '[
      "apps.legal-inquiry.roles.legal-inquiry:teacher@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert@*",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@*",
      "apps.legal-inquiry.roles.legal-inquiry:director@*",
      "apps.legal-inquiry.roles.legal-inquiry:auditor@*",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@*",
      "roles.admin@*"
    ]'::jsonb
  )

ON CONFLICT (frontend_slug, section_key) DO UPDATE SET
  path_full = EXCLUDED.path_full,
  label = EXCLUDED.label,
  sort_order = EXCLUDED.sort_order,
  allowed_roles = EXCLUDED.allowed_roles,
  updated_at = CURRENT_TIMESTAMP;

COMMIT;
