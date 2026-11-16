# Flow data — استعلامات حقوقی (lims)

## محتوا

| فایل | کار |
|------|-----|
| `seed-workflow-lims.sql` | domain `lims` + ۲ flow spec + ۶ form spec روی `flow_orchestrator` |

## اجرا

```
psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/04-legal-inquiry/flow-data/seed-workflow-lims.sql
```

پیش‌نیاز: workspace `ministry-of-education` (مثل کارورزی).

## بازتولید

پس از هر تغییر در `specs/medu-apps/legal/lims/runtime/` یا `index.spec.json`:

```
node databases/assessment/04-legal-inquiry/scripts/generate-lims-workflow-seed.mjs
```

خروجی همیشه idempotent است (DELETE/INSERT نسخهٔ فعلی + ARCHIVE نسخه‌های قدیمی‌تر PUBLISHED).

## نمونهٔ الگو

`databases/assessment/03-internship/flow-data/` — همان سه‌لایه: spec JSON (برای انسان/generator) → seed SQL (منبع حقیقت نصب) → آینهٔ DB در سرویس محصول.
