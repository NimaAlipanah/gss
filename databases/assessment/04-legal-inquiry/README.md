# دیتابیس استعلامات حقوقی (lims)

الگوی معماری: `databases/assessment/03-internship/` — سه دیتابیس جدا (اسکیل product-database).

## ساختار

```
databases/assessment/04-legal-inquiry/
├── lims.schema.sql             ← DDL کامل نصب تازه (snapshot از Prisma migrations)
├── migration/
│   └── lims.move-tables-to-lims-schema.20261116142500.sql  ← انتقال جداول از public به schema lims
├── flow-data/
│   └── seed-workflow-lims.sql   ← domain + flow/form specها روی flow_orchestrator
├── scripts/
│   └── generate-lims-workflow-seed.mjs
├── 01-iam-app.sql               ← iam_apps + related_roles روی SSO
├── 02-api-access-rules.sql      ← api_access_rules روی SSO
├── 03-module-access.sql         ← ماتریس دسترسی ماژول روی DB محصول (lims.app_config)
├── 04-upro-profiles.sql         ← تخصیص نقش پایلوت در upro.person_organ_profiles (روی base-entity)
├── 05-role-names-and-shell-sections.sql ← نام نقش‌ها (iam_role_names) + سکشن‌های شل (frontend_access_sections) روی SSO
├── 07-track-owner-only-acl.sql ← حذف ACL عمومی track (owner-only؛ بعد از 02)
├── 08-pg-trgm.sql              ← CREATE EXTENSION pg_trgm + GIN searchText (نیاز به نقش مجاز)
```

## ترتیب اجرا

| # | فایل | دیتابیس |
|---|------|---------|
| ۱ | `lims.schema.sql` (نصب تازه) — یا `prisma migrate deploy` برای محیط‌های Prisma | `campaign_lims` |
| ۲ | `01-iam-app.sql` | `campaign_sso` |
| ۳ | `02-api-access-rules.sql` | `campaign_sso` |
| ۴ | `07-track-owner-only-acl.sql` — track دیگر public نیست (owner-only) | `campaign_sso` |
| ۵ | `03-module-access.sql` | `campaign_lims` |
| ۶ | `04-upro-profiles.sql` — تخصیص نقش به کاربران پایلوت + ای‌پی (`CMPpr0020`) | `campaign_base_entity` |
| — | نصب موجود بدون reseed: `node scripts/campaign/ensure-lims-ap.mjs` (شخص + SSO + نقش‌ها) | `campaign_base_entity` + `campaign_sso` |
| ۷ | `05-role-names-and-shell-sections.sql` — نام نقش‌ها + سکشن‌های شل | `campaign_sso` |
| ۸ | `08-pg-trgm.sql` — extension + ایندکس جستجو (در صورت نبود، Nest soft-fail + meta.degraded) | `campaign_lims` |
| ۹ | `flow-data/seed-workflow-lims.sql` — پس از تغییر `iamRoleBindings` دوباره generate + apply | `campaign_flow_orchestrator` |

تولید مجدد seed فلو از spec:

```bash
node databases/assessment/04-legal-inquiry/scripts/generate-lims-workflow-seed.mjs
psql -d campaign_flow_orchestrator -f databases/assessment/04-legal-inquiry/flow-data/seed-workflow-lims.sql
```

`iamRoleBindings` باید با کلیدهای UPRO/FE باشد (`apps.legal-inquiry.roles.legal-inquiry:expert`)، نه شکل کوتاه `apps.legal-inquiry.roles.expert`.

## نکتهٔ مهم — اسکیمای lims

جداول محصول باید زیر اسکیمای `lims` باشند نه `public` (جدول `_prisma_migrations` عمداً در `public` می‌ماند).

- سرویس: `DATABASE_URL=postgresql://.../campaign_lims?schema=lims`
- نصب موجود با جداول در `public`: اجرای `migration/lims.move-tables-to-lims-schema.20261116142500.sql` روی `campaign_lims` (idempotent؛ جداول را با `ALTER TABLE ... SET SCHEMA` منتقل می‌کند و اگر قبلاً منتقل شده‌اند خطا نمی‌دهد).

```bash
psql -d campaign_lims -f databases/assessment/04-legal-inquiry/migration/lims.move-tables-to-lims-schema.20261116142500.sql
```

## env سرویس

```env
DATABASE_URL=postgresql://CHANGE_ME:CHANGE_ME@HOST:5432/campaign_lims?schema=lims
```
