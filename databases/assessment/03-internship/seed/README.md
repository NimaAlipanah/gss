# seed — دادهٔ نمونهٔ پایلوت / توسعه کارورزی

## هدف

دادهٔ **غیرکاتالوگ** برای تست و پایلوت: دانش‌آموز نمونه، مدیر، مجوز، کلاس عملیاتی، cleanup/reset.

این پوشه جایگزین `migration/` یا `sso-parts/` نیست.

## قوانین

1. فقط محیط‌های non-prod / پایلوت مگر صریحاً خلافش گفته شود.
2. تا حد ممکن idempotent.
3. Secret واقعی commit نکنید.
4. نقش‌ها و sectionهای عمومی محصول در `../sso-parts` تعریف می‌شوند؛ اینجا فقط **تخصیص به کاربر نمونه**.

## تاریخچه

| تاریخ | تغییر |
|-------|--------|
| 2026-08-31 | mock کامل تخصیص عوامل اداری — کلاس+سقف+پروفایل پیش‌نویس (`internship-seed-bahonar-admin-staff-assignment-mock.sql`) |
| 2026-08-06 | mock عوامل آموزشی + UPRO اداری شهیدباهنر۱ (`internship-seed-bahonar-mock-educational-staff.sql`) |
| 2026-07-29 | seed ابلاغ HRM عوامل اداری شهیدباهنر۱ (`internship-seed-hrm-eblagh-bahonar-admin-staff*.sql`) |
| 2026-07-29 | انتقال seed/dev/reset از ریشهٔ `databases/` به اینجا |
