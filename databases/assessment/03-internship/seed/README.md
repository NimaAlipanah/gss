# seed — داده اولیه کارورزی

## لازم برای راه‌اندازی

این دو فایل را برای راه‌اندازی اجرا کن — بدون اینها سامانه رشته‌ها و دوره‌ها را نمی‌شناسد:

```bash
psql -d internship -f databases/assessment/03-internship/seed/internship-seed-major-internship-catalog-data.sql
psql -d internship -f databases/assessment/03-internship/seed/internship-seed-internship-course-catalog-data.sql
```

## اختیاری — تنظیمات فاز لانچ

این فایل‌ها رفتار UI را کنترل می‌کنند (کدام بخش‌ها فعال باشند).
اگر اجرا نکنی، سرویس مقادیر پیش‌فرض خودش را استفاده می‌کند.

| فایل | توضیح |
|------|-------|
| `internship-seed-launch-phase-location-registration.sql` | فعال‌سازی فاز ثبت محل |
| `internship-seed-restrict-access-timing-location-only.sql` | محدود کردن دسترسی به مجوز + ثبت محل |
| `internship-seed-launch-centers-for-experts.sql` | فعال‌سازی بانک مراکز برای کارشناسان |
| `internship-seed-workplace-experiences-expert-review.sql` | فعال‌سازی بررسی تجربیات توسط کارشناس |
