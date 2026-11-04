# flow-data/patches — تغییرات تدریجی فلو کارورزی

## نام‌گذاری

```
internship.flow.<شرح-کوتاه>.<YYYYMMDDHHmmss>.sql
```

مثال: `internship.flow.staff-assignment-v10-pending-region-edit.20260806153400.sql`

## قوانین

1. فقط `flow_orchestrator` — نه SSO، نه DB محصول.
2. Idempotent؛ کلید دقیق form/flow را هدف بگیرید.
3. بعد از merge، در صورت امکان فایل canonical والد را هم به‌روز کنید.
4. ترتیب اجرا = ترتیب timestamp در نام فایل.
5. فایل‌های قبلی را edit نکنید.

## فهرست (منتقل‌شده از ریشه)

| فایل | شرح |
|------|-----|
| `internship.flow.spec-catalog-meta.*` | متای کاتالوگ فلو |
| `internship.flow.review-forms-decision-v1.*` | فرم‌های تصمیم |
| `internship.flow.location-registration-v5.*` | seed قدیمی محل |
| `internship.flow.location-registration-v6-update.*` | آپدیت v6 محل |
| `internship.flow.staff-assignment-v10-pending-region-edit.*` | v9→v10: recallPolicy + lockSchoolEditUntilRegionDecision (jsonb_set روی DB موجود) |
| `internship.flow.staff-assignment-v6`…`v8` | نسخه‌های قدیمی تخصیص کادر |
| `internship.flow.*-pointer.*` | اشاره‌گر نسخه‌های قدیمی |
| `internship.flow.repair-*` | تعمیر instanceها |

## تاریخچه

| تاریخ | تغییر |
|-------|--------|
| 2026-07-29 | ایجاد پوشه و انتقال پچ‌های قدیمی با timestamp |
