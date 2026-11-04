# الگوی استاندارد پیاده‌سازی App در میکروفرانت

این سند الگوی استانداردی را ثبت می‌کند که برای `mf-registration` استفاده شد و باید در میکروفرانت‌های بعدی نیز تکرار شود.

## هدف
- یکسان‌سازی ساختار `App.tsx`، `Layout.tsx` و `app.spec.ts`
- جلوگیری از پیاده‌سازی‌های موردی و ناسازگار بین میکروفرانت‌ها
- آماده‌سازی مسیر برای اعمال IAM/component-access و توسعه مرحله‌ای صفحات

## ساختار فایل‌ها (حداقل)
- `src/app.spec.ts` — منبع تعریف صفحات/مسیرها/کامپوننت‌های صفحه
- `src/Layout.tsx` — لایه مشترک UI با `AppLayout` و `UserMenu`
- `src/App.tsx` — سیم‌کشی مسیرها با `PageTabsRoutes` مبتنی بر `app.spec`
- `src/env.ts` — کانفیگ محیط و مقادیر سازگار با `AuthGuard`

## قرارداد `app.spec.ts`
- برای هر صفحه `path_pattern` تعریف شود.
- برای هر route داخل صفحه، `path`، `name`، `title` و `meta.components` تعریف شود.
- نام کامپوننت‌ها از قراردادهای پروژه پیروی کند:
  - `add-form`, `edit-form`, `delete-item`
  - `export-json`, `import-json`
  - `*-list`
- ترتیب نمایش منو با `sort_order` و `showInMenu` کنترل شود.

## قرارداد `Layout.tsx`
- از `AppLayout` استفاده شود.
- `sidebarPosition="right"` برای UI فارسی/RTL حفظ شود.
- `UserMenu` با `API_SSO` و `loginRedirectUrl` متصل شود.
- کلید تغییر تم (روشن/تاریک) با `useThemeMode` اضافه شود.
- محتوای route داخل `Outlet` رندر شود.

## قرارداد `App.tsx`
- حتماً از ترکیب زیر استفاده شود:
  - `ThemeProvider`
  - `AuthGuard`
  - `PageTabsRoutes`
- `pages` از `APP_SPEC.frontend.pages` تولید شود (نه hardcode پراکنده).
- برای هر route یک map مرکزی (`routeElementsRegistry`) نگهداری شود.
- routeهای پایه‌ای که نیاز به پیش‌فرض دارند با `Navigate` مدیریت شوند.
- `sidebarPagesRoutesComponents` از `pages` فیلتر/مرتب شود:
  - حذف `disabled`
  - احترام به `showInMenu`
  - مرتب‌سازی با `sort_order`

## الگوی صفحه Placeholder در فاز اول
تا قبل از پیاده‌سازی کامل هر صفحه، برای هر route از یک placeholder استاندارد استفاده شود که:
- عنوان صفحه/route را نشان دهد.
- `pagePath` و `routePath` را نمایش دهد.
- `meta.components` را برای توسعه‌دهنده/تحلیل‌گر قابل مشاهده کند.

این کار باعث می‌شود قبل از تکمیل UI، نقشه مسیرها و کامپوننت‌ها قابل تست باشد.

## قرارداد `env.ts`
برای سازگاری با `AuthGuard` این مقادیر باید وجود داشته باشند:
- `APP_BASENAME`
- `APP_NAME`
- `API_SSO`
- `SHELL_ORIGIN`
- `SECTIONS_FILTER_DISABLED` (در صورت نیاز به خاموش بودن فیلتر سکشن در فاز ابتدایی)

## چک‌لیست پذیرش
- `App.tsx` مبتنی بر `PageTabsRoutes` و `APP_SPEC` باشد.
- `Layout.tsx` شامل `AppLayout + UserMenu + Theme Toggle` باشد.
- routeهای منوی جانبی از `app.spec` استخراج شوند.
- پروژه بدون خطای lint در فایل‌های فرانت جدید باشد.
- اجرای route پایه میکروفرانت (مثلاً `/registration`) صفحه معتبر نشان دهد.

## نمونه مرجع
- پیاده‌سازی مرجع این الگو:
  - `frontends/education/01-mf-registration/src/App.tsx`
  - `frontends/education/01-mf-registration/src/Layout.tsx`
  - `frontends/education/01-mf-registration/src/app.spec.ts`
