# flow-data — فلو و فرم‌های internship در flow_orchestrator

## هدف

دادهٔ **domain / form_specs / flow_specs** مربوط به فرایندهای کارورزی روی دیتابیس `flow_orchestrator`.

## ساختار

```
flow-data/
├── README.md
├── seed-workflow-internship-timing.sql
├── seed-workflow-internship-location-registration.sql
├── seed-workflow-internship-classification.sql
├── seed-workflow-internship-staff-assignment.sql
├── internship-seed-*-flow-vN.sql   ← خروجی generator (نسخهٔ جاری)
└── patches/                        ← تغییرات تدریجی / نسخه‌های قدیمی
```

| مسیر | کی استفاده شود |
|------|----------------|
| `seed-workflow-internship-*.sql` | greenfield / re-seed canonical |
| `internship-seed-*-flow-vN.sql` | نسخهٔ جاری تولیدشده از اسپک |
| `patches/*.sql` | DB زنده / نسخه‌های قدیمی / repair |

## قرارداد patches

نام‌گذاری:

```
internship.flow.<شرح-کوتاه>.<YYYYMMDDHHmmss>.sql
```

قوانین:

1. هر تغییر نسخهٔ فلو یا فرم روی محیط زنده → یک patch جدید
2. Patch باید idempotent باشد
3. بعد از چند patch، seed canonical را refresh کنید
4. جزئیات در [`patches/README.md`](./patches/README.md)

## هم‌گام‌سازی از اسپک

```bash
node databases/assessment/03-internship/scripts/_seed-internship-workflow-from-specs.mjs
node databases/assessment/03-internship/scripts/_seed-internship-classification-workflow-from-specs.mjs
node databases/assessment/03-internship/scripts/_seed-internship-staff-assignment-workflow-from-specs.mjs
```

یا از ریشهٔ repo:

```bash
node scripts/generate-internship-staff-assignment-seed.mjs
node scripts/generate-internship-classification-seed.mjs
node scripts/generate-internship-location-seed.mjs
```

## تاریخچه

| تاریخ | تغییر |
|-------|--------|
| 2026-07-29 | انتقال به `flow-data/` + `patches/` با timestamp |
