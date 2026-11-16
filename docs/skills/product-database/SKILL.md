---
name: product-database
description: >-
  Designs product PostgreSQL schemas, idempotent migrations, and seed layout
  following internship databases/assessment/03-internship. Use when creating
  DDL, migrations, catalog seeds, or separating product DB from SSO and
  flow_orchestrator databases.
---

# دیتابیس محصول

## کی استفاده شود

- schema / جدول / constraint جدید برای ماژول
- migration یا seed دادهٔ محصول
- جدا کردن DB محصول از SSO و flow

## سه دیتابیس (قاطی نکن)

| دیتابیس | محتوا |
|---------|--------|
| محصول (مثلاً `internship` / `campaign_internship`) | جداول کسب‌وکار، وضعیت پرونده، catalog |
| SSO / IAM | نقش، `api_access_rules`, section شل |
| `flow_orchestrator` | تعریف فلو و فرم (seed از flow-data) |

سرویس محصول **فقط** به DB خودش query می‌زند. به SSO و flow از طریق API/seed وصل شو، نه SQL مشترک در runtime.

## قرارداد پوشه (الگوی کارورزی)

```
databases/assessment/NN-<name>/
  <name>.schema.sql     ← DDL کامل نصب تازه
  migration/            ← پچهای زمانی idempotent
  seed/                 ← دادهٔ محصول (catalog و …)
  sso-parts/            ← SQL برای DB SSO (فایل جدید؛ اسکیل IAM)
  flow-data/            ← seed فلو (اسکیل workflow)
  README.md             ← ترتیب اجرا
```

مرجع: `databases/assessment/03-internship/README.md`

## قوانین DDL

1. schema اختصاصی محصول (مثلاً `internship.`).
2. وضعیت‌ها با CHECK یا enum محدود؛ transition در سرویس enforce می‌شود.
3. FK و partial unique برای قوانین کسب‌وکار تکرارشونده (نمونه: تجربه محل کار در `index.spec.json`).
4. ستون‌های audit (`created_at`, `updated_at`, reviewer از session — نام تصمیم‌گیرنده را از کلاینت persist نکن مگر نیاز audit صریح).
5. SQL موجود کارورزی و seedهای مشترک را **edit نکن**؛ برای محصول جدید فایل جدید بساز.

## Migration

- یک فایل per change با timestamp در نام: `NN.<topic>.YYYYMMDDHHMMSS.sql`
- idempotent: `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` / guarded DO blocks
- اجرای دوباره نباید خطا بدهد
- backfill را از DDL تمیز جدا کن وقتی ممکن است

مرجع فولدر: `databases/assessment/03-internship/migration/`

## Seed محصول

- catalog و دادهٔ لازم برای launch در `seed/`
- کاربر پایلوت / نقش → معمولاً SSO یا اسکریپت کمپین؛ با DDL قاطی نکن
- generator از spec اگر لازم بود در `scripts/` — منبع حقیقت seed نهایی همان فایل SQL است

## env سرویس

```
<MODULE>_DATABASE_READ_URL=postgresql://...@host:5432/<db>
<MODULE>_DATABASE_WRITE_URL=postgresql://...@host:5432/<db>
```

در کمپین ممکن است DB نام `campaign_<module>` داشته باشد؛ الگو همان است. رمز واقعی را در اسکیل/مثال commit نکن — placeholder.

`databases/campaign/` فقط نصب بوت‌کمپ است؛ الگوی معماری محصول را از `databases/assessment/03-internship/` بگیر.

## قدم‌ها برای AI

1. موجودیت‌ها و statusها را از تحلیل/index.spec فهرست کن.
2. `*.schema.sql` نصب تازه بنویس.
3. تغییر بعدی را migration جدا کن، نه دستکاری بی‌سروصدا روی schema اگر محیط‌های نصب‌شده دارید.
4. seed catalog را جدا بگذار.
5. در README ترتیب: schema → (SSO parts) → (flow-data) → seed.

## چک‌لیست تمام‌شدن

- [ ] DB محصول از SSO و flow جدا است
- [ ] schema نصب تازه قابل اجراست
- [ ] migrationها idempotent هستند
- [ ] seed DDL را عوض نمی‌کند
- [ ] فایل seed/SSO موجود کارورزی edit نشده
- [ ] هیچ رمز واقعی در SQL/example نیست

## ضدالگو

| نکن | بکن |
|-----|-----|
| جدول محصول داخل DB SSO | DB اختصاصی |
| edit `internship.schema.sql` برای اپ دیگر | schema جدید `NN-*` |
| password واقعی در repo | `CHANGE_ME` / env |
| اعتماد به `AUTO_CREATE` در prod بدون migration | migration نسخه‌دار |

## منابع بیشتر

- [reference.md](reference.md)
- `databases/assessment/03-internship/internship.schema.sql`
- `specs/medu-apps/education/internship/index.spec.json` (entityCore)
