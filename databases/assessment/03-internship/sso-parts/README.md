# sso-parts — کاتالوگ IAM سامانه‌ی کارورزی

## هدف

اسکریپت‌های **idempotent / upsert** برای seed روی دیتابیس **SSO / IAM** (نه DB محصول).

## دیتابیس هدف

- معمولاً `sso` یا `sso_runtime`

## ترتیب اجرا (اجباری)

| # | فایل | کار |
|---|------|-----|
| 01 | `01-iam-app-related-roles.sql` | `related_roles` اپ internship |
| 02 | `02-api-access-rules.sql` | `api_access_rules` اصلی |
| 03 | `03-api-access-flow-runtime.sql` | دسترسی flow-runtime |
| 04 | `04-api-access-hq-consent-template.sql` | HQ consent template |
| 05 | `05-role-names-and-shell-sections.sql` | `iam_role_names` + sectionهای شِل |
| 06 | `06-hq-analytics-section.sql` | section analytics HQ |
| 07 | `07-hq-impersonate-section.sql` | section impersonate HQ |
| 08 | `08-hq-runtime-section.sql` | section runtime HQ |
| 09 | `09-manager-daily-reports-section.sql` | گزارشات روزانه مدیر |
| 10 | `10-enable-impersonation.sql` | `impersonation_config` |
| 11 | `11-staff-base-entity-api-access.sql` | دسترسی staff به base-entity |
| 12 | `12-gateway-api-access-merge.sql` | merge gateway API access |
| 13 | `13-student-location-registration-access.sql` | دسترسی دانش‌آموز به ثبت محل |

```bash
psql -d sso -f databases/assessment/03-internship/sso-parts/01-iam-app-related-roles.sql
# … تا 13
```

اجرای یک‌جا (shim):

```bash
psql -d sso -f databases/sso-internship-dynamic-iam-deploy.sql
```

## چه چیزی اینجا نگذارید

- DDL جداول محصول → `../migration/` یا `../internship.schema.sql`
- فلو/فرم → `../flow-data/`
- کاربر پایلوت → `../seed/`

## تاریخچه

| تاریخ | تغییر |
|-------|--------|
| 2026-07-29 | جداسازی به `sso-parts/` با ترتیب 01…13 |
