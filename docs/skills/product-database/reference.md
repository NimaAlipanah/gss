# مرجع — دیتابیس محصول

## ترتیب نصب کارورزی

از `databases/assessment/03-internship/README.md`:

1. `internship.schema.sql` روی DB محصول
2. `sso-parts/*.sql` به ترتیب روی DB SSO
3. `flow-data/seed-workflow-internship-*.sql` روی `flow_orchestrator`
4. `seed/*.sql` روی DB محصول

## نمونه موجودیت از index.spec

`specs/medu-apps/education/internship/index.spec.json` فیلد `entityCore` دارد؛ برای طراحی جدول از آن الگو بگیر:

- نام جدول schema-qualified
- status list و constraint
- فیلدهایی که **نباید** persist شوند (مثلاً نام reviewer از session)
- partial unique برای حالت‌های active

## پوشه‌های مرتبط کمپین

| مسیر | نقش |
|------|-----|
| `databases/campaign/schema/` | schemaهای بسته‌شده برای بوت‌کمپ |
| `databases/campaign/seed/` | seed حساب و workspace کمپین |
| `databases/assessment/03-internship/` | الگوی معماری محصول |

برای محصول جدید در کمپین، الگوی assessment را دنبال کن؛ فقط در صورت نیاز seed کمپین جدا اضافه شود.

## نام‌گذاری migration (نمونه موجود)

```
internship.staff-assignment-architecture.20260728083528.sql
internship.workplaces-schema.20260701092704.sql
internship.class-grade-submission.20260809153000.sql
```

پیشوند ماژول + موضوع + timestamp.

## Read / write split

کارورزی از URL جدا برای read و write پشتیبانی می‌کند (`INTERNSHIP_DATABASE_READ_URL` / `_WRITE_URL`). اگر محصول سنگین خواندن دارد همان الگو را در نظر بگیر؛ در غیر این صورت یک URL هم کافی است ولی نام‌گذاری env را یکدست نگه دار.

## چیزهایی که اینجا نمی‌آید

- نقش و `api_access_rules` → اسکیل `iam-and-roles`
- `$flow_spec$` داخل SQL فلو → اسکیل `workflow-specs`
- منطق transition وضعیت → اسکیل `product-service`
