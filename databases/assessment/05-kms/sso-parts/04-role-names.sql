-- نام نقش‌های کوتاه برای IAM role-build-settings (الگوی کارورزی).
-- اجرا روی دیتابیس SSO.

BEGIN;

INSERT INTO public.iam_role_names (name, title, description, created_at, updated_at)
VALUES
  ('system_admin', 'مدیر سیستم — مدیریت دانش', 'مدیریت کامل KMS در سطح ستاد', NOW(), NOW()),
  ('knowledge_manager', 'مدیر دانش', 'پایش، چرخه عمر، تنظیمات فرایندی', NOW(), NOW()),
  ('kms_team_manager', 'مدیر تیم مدیریت دانش ستاد', 'مدیریت تیم و شاخه‌ها در ستاد', NOW(), NOW()),
  ('kms_team_member', 'عضو تیم مدیریت دانش', 'بررسی شاخه و اسناد آموزشی', NOW(), NOW()),
  ('expert', 'خبره / داور — مدیریت دانش', 'داوری دانش و مشارکت', NOW(), NOW()),
  ('author', 'ثبت‌کننده دانش', 'ثبت و ارسال دانش', NOW(), NOW()),
  ('reader', 'مخاطب دانش', 'جستجو و مشاهده دانش منتشرشده', NOW(), NOW())
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  updated_at = NOW();

COMMIT;
