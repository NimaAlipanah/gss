-- 01-iam-app.sql — register kms app + frontend_access_sections (8 menu sections)
INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'kms',
  'سامانه مدیریت دانش',
  'بانک دانش سازمانی — ثبت، داوری، انتشار، مشارکت و چرخه عمر',
  '[
    "apps.kms.roles.system_admin",
    "apps.kms.roles.knowledge_manager",
    "apps.kms.roles.kms_team_manager",
    "apps.kms.roles.kms_team_member",
    "apps.kms.roles.expert",
    "apps.kms.roles.author",
    "apps.kms.roles.reader"
  ]'::jsonb,
  NOW(), NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.author.kartabl', '/kms#/author', 'کارتابل ثبت‌کننده / ثبت دانش', 100, '["apps.kms.roles.author@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.author.kartabl'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.expert.inbox', '/kms#/expert', 'کارتابل داوری خبره', 200, '["apps.kms.roles.expert@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.expert.inbox'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.branch.inbox', '/kms#/branches', 'بررسی شاخه‌های پیشنهادی', 300, '["apps.kms.roles.kms_team_member@*","apps.kms.roles.kms_team_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.branch.inbox'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.public.search', '/kms#/search', 'جستجو و مشاهده دانش', 400, '["apps.kms.roles.reader@*","apps.kms.roles.author@*","apps.kms.roles.expert@*","apps.kms.roles.knowledge_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.public.search'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.settings', '/kms#/settings', 'تنظیمات فرایندی L1–L4', 500, '["apps.kms.roles.system_admin@*","apps.kms.roles.knowledge_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.settings'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.training', '/kms#/training', 'اسناد آموزشی خبرگان', 600, '["apps.kms.roles.kms_team_manager@*","apps.kms.roles.expert@*","apps.kms.roles.knowledge_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.training'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.manager.lifecycle', '/kms#/lifecycle', 'چرخه عمر و کارتابل مدیر دانش', 700, '["apps.kms.roles.knowledge_manager@*","apps.kms.roles.kms_team_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.manager.lifecycle'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.reports', '/kms#/reports', 'گزارش‌های مدیریتی', 800, '["apps.kms.roles.system_admin@*","apps.kms.roles.knowledge_manager@*","apps.kms.roles.kms_team_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.reports'
);

INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', 'kms.users', '/kms#/users', 'مدیریت کاربران و دسترسی‌ها', 850, '["apps.kms.roles.system_admin@*","apps.kms.roles.knowledge_manager@*"]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = 'kms.users'
);

