# flow-data — فلو و فرم‌های internship در flow_orchestrator

## ساختار

```
flow-data/
├── seed-workflow-internship-timing.sql            ← فرآیند کسب مجوز زمان‌بندی
├── seed-workflow-internship-location-registration.sql  ← ثبت محل کارورزی
├── seed-workflow-internship-classification.sql    ← کلاس‌بندی هنرجویان
├── seed-workflow-internship-staff-assignment.sql  ← تخصیص نیروی اداری
├── seed-workflow-internship-grade-submission.sql  ← ثبت نمره (ضمیمه ۲)
└── patches/                                       ← پچ روی DB زنده
```

## نصب تازه

```bash
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-timing.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-classification.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-staff-assignment.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-grade-submission.sql
```

## به‌روزرسانی از spec

```bash
node databases/assessment/03-internship/scripts/_seed-internship-workflow-from-specs.mjs
node databases/assessment/03-internship/scripts/_seed-internship-classification-workflow-from-specs.mjs
node databases/assessment/03-internship/scripts/_seed-internship-staff-assignment-workflow-from-specs.mjs
node databases/assessment/03-internship/scripts/_seed-internship-grade-submission-workflow-from-specs.mjs
```

خروجی script را مستقیماً جایگزین فایل `seed-workflow-*.sql` مربوطه کنید.

## قوانین

1. هر فایل `seed-workflow-*.sql` منبع حقیقت همان فلو است — DELETE/INSERT کامل
2. تغییر روی DB زنده → یک فایل پچ در `patches/` با timestamp
3. بعد از اعمال پچ روی همه محیط‌ها، seed canonical را آپدیت و پچ را حذف کنید
