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
```

## ترتیب اجرا

| # | فایل | دیتابیس |
|---|------|---------|
| ۱ | `lims.schema.sql` (نصب تازه) — یا `prisma migrate deploy` برای محیط‌های Prisma | `campaign_lims` |
| ۲ | `01-iam-app.sql` | `campaign_sso` |
| ۳ | `02-api-access-rules.sql` | `campaign_sso` |
| ۴ | `03-module-access.sql` | `campaign_lims` |
| ۵ | `04-upro-profiles.sql` — تخصیص نقش به کاربران پایلوت | `campaign_base_entity` |
| ۶ | `05-role-names-and-shell-sections.sql` — نام نقش‌ها + سکشن‌های شل | `campaign_sso` |
| ۷ | `flow-data/seed-workflow-lims.sql` | `campaign_flow_orchestrator` |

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
