# قراردادهای فرانت (خلاصه)

برای جزئیات کامل، این سند را ببینید:

**[docs/ai-guidelines/frontend-shared-ui-and-iam-component-access.md](docs/ai-guidelines/frontend-shared-ui-and-iam-component-access.md)**

## خلاصه

1. **shared-ui:** دکمه، دیالوگ، جدول، صفحه‌بندی، فیلد متنی و اکشن‌ها را از `@integrated-systems/shared-ui` بگیر؛ دکمه با `variant`های `primary` / `secondary` / `danger`.
2. **IAM روی UI:** روی کنترل‌های حساس `componentAccess={{ routePath, componentName }}` بگذار؛ نام فنی با ایمپورت Entity-Core و `path_full#fragment` یکی باشد.
3. **پیکربندی:** مسیرها و نام‌های فنی را در یک فایل مرکزی (مثل `iamPageComponents.ts`) نگه دار.
4. **بخش بزرگ:** در صورت نیاز `RequireComponentAccess` از همان پکیج.
5. **MUI:** فقط جایی که shared-ui کافی نیست (مثلاً Autocomplete، Tabs).

قانون Cursor مرتبط: `.cursor/rules/shared-ui-iam-access.mdc` (هنگام کار روی `frontends/**` و `packages/shared-ui/**`).
