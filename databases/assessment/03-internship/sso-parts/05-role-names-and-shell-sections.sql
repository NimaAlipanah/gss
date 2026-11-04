-- کارورزی و کارآموزی — نام نقش‌ها + بخش‌های دسترسی فرانت (IAM)
-- اجرا روی دیتابیس SSO/IAM:
--   PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/sso-seed-internship-role-names-and-frontend-sections.sql
--
-- نقش‌های سامانه (۷ نقش پروتوتایپ + مدیر اپ):
--   هنرجو              → roles.student@<مدرسه>           (UPRO عمومی — بدون IAM)
--   مدیر هنرستان       → roles.admin@<مدرسه>             (UPRO عمومی — بدون IAM)
--   مربی ناظر          → apps.internship.roles.supervisor@<مدرسه>      (IAM — اعطا توسط مدیر)
--   کارشناس کارگاه     → apps.internship.roles.workshop-expert@<مدرسه> (IAM — اعطا توسط مدیر)
--   کارشناس منطقه      → apps.internship.roles.region-expert@<منطقه>
--   کارشناس استان      → apps.internship.roles.province-expert@<استان>
--   کارشناس ستاد       → apps.internship.roles.hq@IR2O2
--   مدیر اپ            → apps.internship.roles.app-manager@IR2O2

BEGIN;

-- ── ۱) نام نقش‌ها (role-build-settings / role-names) ─────────────────────
INSERT INTO public.iam_role_names (name, title, description, created_at, updated_at)
VALUES
  (
    'region-expert',
    'کارشناس منطقه — کارورزی و کارآموزی',
    'تأیید مجوز زمان‌بندی و دوره — مرحله منطقه (orgPath سطح منطقه)',
    NOW(), NOW()
  ),
  (
    'province-expert',
    'کارشناس استان — کارورزی و کارآموزی',
    'تأیید مجوز زمان‌بندی و دوره — مرحله استان (orgPath سطح استان)',
    NOW(), NOW()
  ),
  (
    'hq',
    'کارشناس ستاد — کارورزی و کارآموزی',
    'تأیید مجوز زمان‌بندی — مرحله ستاد (orgPath=IR2O2)',
    NOW(), NOW()
  ),
  (
    'supervisor',
    'مربی ناظر — کارورزی و کارآموزی',
    'سطح مدرسه — اعطا توسط مدیر هنرستان (صفحه hr / مدیریت کاربران)',
    NOW(), NOW()
  ),
  (
    'app-manager',
    'مدیر اپ — کارورزی و کارآموزی',
    'مدیریت سامانه، سیاست‌های زمان اجرا، دسترسی نقش‌ها و گزارش‌های ستاد',
    NOW(), NOW()
  )
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  updated_at = EXCLUDED.updated_at;

-- ── ۲) بخش‌های دسترسی فرانت (frontend_slug = internship) ─────────────────
-- path_full با hash-route پروتوتایپ (#/…) هم‌خوان است.

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
VALUES
  -- پوستهٔ اپ — همهٔ نقش‌های مجاز internship
  (
    'internship', 'internship.shell', '/internship',
    'پوستهٔ سامانه کارورزی و کارآموزی', 10,
    '[
      "roles.student@*",
      "roles.admin@*",
      "apps.internship.roles.supervisor@*",
      "apps.internship.roles.workshop-expert@*",
      "apps.internship.roles.region-expert@*",
      "apps.internship.roles.province-expert@*",
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),

  -- ── هنرجو (UPRO: roles.student) ──
  (
    'internship', 'internship.student.dashboard', '/internship#/dashboard',
    'داشبورد هنرجو', 100,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.location', '/internship#/location',
    'محل کارآموزی', 110,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.reports', '/internship#/reports',
    'گزارش‌های روزانه', 120,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.experiences', '/internship#/experiences',
    'تجربیات دوره', 130,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.survey', '/internship#/survey',
    'نظرسنجی', 140,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.certificate', '/internship#/certificate',
    'گواهی', 150,
    '["roles.student@*"]'::jsonb
  ),
  (
    'internship', 'internship.student.centers', '/internship#/centers',
    'بانک مراکز (هنرجو)', 160,
    '["roles.student@*"]'::jsonb
  ),

  -- ── مدیر هنرستان (UPRO: roles.admin @ مدرسه) ──
  (
    'internship', 'internship.manager.dashboard', '/internship#/dashboard',
    'داشبورد مدیر هنرستان', 200,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.location-review', '/internship#/location-review',
    'بررسی محل‌های کارآموزی', 210,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.students', '/internship#/students-directory',
    'لیست هنرجویان', 220,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.classes', '/internship#/classes',
    'مدیریت کلاس‌ها', 230,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.hr', '/internship#/hr',
    'مدیریت کاربران (اعطای مربی ناظر / کارشناس کارگاه)', 240,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.timing-permission', '/internship#/timing-permission',
    'مجوز دوره کارآموزی — لیست پرونده‌ها', 250,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.timing-create', '/internship#/timing-permission-create',
    'ایجاد پرونده مجوز', 260,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.grades', '/internship#/grades',
    'مدیریت نمرات', 270,
    '["roles.admin@*"]'::jsonb
  ),
  (
    'internship', 'internship.manager.certificate-issue', '/internship#/certificate-issue',
    'صدور گواهی', 280,
    '["roles.admin@*"]'::jsonb
  ),

  -- ── مربی ناظر (IAM @ مدرسه — اعطا توسط مدیر) ──
  (
    'internship', 'internship.supervisor.dashboard', '/internship#/dashboard',
    'داشبورد مربی ناظر', 300,
    '["apps.internship.roles.supervisor@*"]'::jsonb
  ),
  (
    'internship', 'internship.supervisor.classes', '/internship#/my-classes',
    'کلاس‌های من (مربی)', 310,
    '["apps.internship.roles.supervisor@*"]'::jsonb
  ),
  (
    'internship', 'internship.supervisor.reports', '/internship#/reports-review',
    'بررسی گزارش‌ها (مربی)', 320,
    '["apps.internship.roles.supervisor@*"]'::jsonb
  ),
  (
    'internship', 'internship.supervisor.grades', '/internship#/grade-entry',
    'ثبت نمرات (مربی)', 330,
    '["apps.internship.roles.supervisor@*"]'::jsonb
  ),
  (
    'internship', 'internship.supervisor.location', '/internship#/location-verify',
    'تأیید محل کارآموزی (مربی)', 340,
    '["apps.internship.roles.supervisor@*"]'::jsonb
  ),

  -- ── کارشناس کارگاه (IAM @ مدرسه — اعطا توسط مدیر) ──
  (
    'internship', 'internship.workshop.dashboard', '/internship#/dashboard',
    'داشبورد کارشناس کارگاه', 400,
    '["apps.internship.roles.workshop-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.workshop.classes', '/internship#/my-classes',
    'کلاس‌های من (کارگاه)', 410,
    '["apps.internship.roles.workshop-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.workshop.reports', '/internship#/reports-review',
    'بررسی گزارش‌ها (کارگاه)', 420,
    '["apps.internship.roles.workshop-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.workshop.grades', '/internship#/grade-entry',
    'ثبت نمرات (کارگاه)', 430,
    '["apps.internship.roles.workshop-expert@*"]'::jsonb
  ),

  -- ── کارشناس منطقه ──
  (
    'internship', 'internship.region.dashboard', '/internship#/dashboard',
    'داشبورد کارشناس منطقه', 500,
    '["apps.internship.roles.region-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.region.timing-approvals', '/internship#/timing-approvals',
    'کارتابل تأیید مجوز (منطقه)', 510,
    '["apps.internship.roles.region-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.region.course-approval', '/internship#/course-approval',
    'تأیید دوره‌ها (منطقه)', 520,
    '["apps.internship.roles.region-expert@*"]'::jsonb
  ),

  -- ── کارشناس استان ──
  (
    'internship', 'internship.province.dashboard', '/internship#/dashboard',
    'داشبورد کارشناس استان', 600,
    '["apps.internship.roles.province-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.province.timing-approvals', '/internship#/timing-approvals',
    'کارتابل تأیید مجوز (استان)', 610,
    '["apps.internship.roles.province-expert@*"]'::jsonb
  ),
  (
    'internship', 'internship.province.course-approval', '/internship#/course-approval',
    'تأیید دوره‌ها (استان)', 620,
    '["apps.internship.roles.province-expert@*"]'::jsonb
  ),

  -- ── کارشناس ستاد + مدیر اپ ──
  (
    'internship', 'internship.hq.dashboard', '/internship#/dashboard',
    'داشبورد ستاد', 700,
    '[
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),
  (
    'internship', 'internship.hq.timing-approvals', '/internship#/timing-approvals',
    'کارتابل تأیید مجوز (ستاد)', 710,
    '[
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),
  (
    'internship', 'internship.hq.settings', '/internship#/hq-settings',
    'تنظیمات ستاد', 720,
    '[
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),

  -- ── مشترک ──
  (
    'internship', 'internship.shared.notifications', '/internship#/notifications',
    'اعلان‌ها', 800,
    '[
      "roles.student@*",
      "roles.admin@*",
      "apps.internship.roles.supervisor@*",
      "apps.internship.roles.workshop-expert@*",
      "apps.internship.roles.region-expert@*",
      "apps.internship.roles.province-expert@*",
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),
  (
    'internship', 'internship.shared.internship-places', '/internship#/internship-places',
    'بانک مکان کارآموزی', 810,
    '[
      "roles.admin@*",
      "apps.internship.roles.supervisor@*",
      "apps.internship.roles.workshop-expert@*",
      "apps.internship.roles.region-expert@*",
      "apps.internship.roles.province-expert@*",
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  ),
  (
    'internship', 'internship.shared.requests', '/internship#/requests',
    'مدیریت درخواست‌ها', 820,
    '[
      "roles.student@*",
      "roles.admin@*",
      "apps.internship.roles.supervisor@*",
      "apps.internship.roles.workshop-expert@*",
      "apps.internship.roles.region-expert@*",
      "apps.internship.roles.province-expert@*",
      "apps.internship.roles.hq@*",
      "apps.internship.roles.app-manager@*"
    ]'::jsonb
  )

ON CONFLICT (frontend_slug, section_key) DO UPDATE SET
  path_full = EXCLUDED.path_full,
  label = EXCLUDED.label,
  sort_order = EXCLUDED.sort_order,
  allowed_roles = EXCLUDED.allowed_roles,
  updated_at = CURRENT_TIMESTAMP;

COMMIT;
