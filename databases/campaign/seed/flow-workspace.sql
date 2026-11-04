-- فضای کاری پیش‌فرض گردش‌کار؛ پیش‌نیاز seedهای کارورزی
INSERT INTO public.workspaces (key, name, description, is_default, is_active, created_at, updated_at)
VALUES ('ministry-of-education', 'وزارت آموزش و پرورش', 'فضای کاری نصب محلی', true, true, NOW(), NOW())
ON CONFLICT (key) DO UPDATE SET is_default = true, is_active = true, updated_at = NOW();
