# migration — مهاجرت‌های افزایشی (بعد از baseline)

## وضعیت فعلی

**نسخهٔ اولیه / کامل اسکیما:** [`../internship.schema.sql`](../internship.schema.sql)

نصب تازه فقط همان فایل را اجرا کنید. فایل‌های این پوشه برای DBهایی است که از قبل baseline قدیمی‌تر دارند.

## از این به بعد

هر تغییر اسکیما روی DB زنده → یک فایل **جدید** اینجا:

```
internship.<شرح-کوتاه-انگلیسی>.<YYYYMMDDHHmmss>.sql
```

مثال: `internship.add-employee-id-admin-staff.20260729120000.sql`

قوانین:

1. فقط DB محصول `internship`
2. Idempotent (`IF NOT EXISTS` / چک ستون)
3. بعد از merge، در صورت امکان `internship.schema.sql` را با وضعیت نهایی هم‌تراز کنید
4. فایل‌های قبلی را edit نکنید — فقط فایل جدید با timestamp جدید

## ترتیب اجرا

ترتیب = مرتب‌سازی lexicographic روی timestamp در نام فایل.

## تاریخچه

| تاریخ | تغییر |
|-------|--------|
| 2026-09-30 | `manager_granted_cadre_memberships`: یکتایی فعال روی شخص+سال+هنرستان (به‌جای شخص+سال) |
| 2026-09-29 | یک فایل واحد: `guest_teacher_memberships` + `manager_granted_cadre_memberships` (با `position_code`) + `hr_roster_events` (append-only) |
| 2026-09-21 | جدول `course_staff_approved_snapshots` + backfill نسخهٔ ۱ از پرونده‌های تأییدشده |
| 2026-07-29 | انتقال مایگریشن‌های ریشه به اینجا + نام‌گذاری timestamp |
