# flow-data — فلو و فرم‌های internship در flow_orchestrator

## ساختار

```
flow-data/
├── seed-workflow-internship-timing.sql                 ← فرآیند کسب مجوز زمان‌بندی
├── seed-workflow-internship-location-registration.sql  ← ثبت محل کارورزی
├── seed-workflow-internship-classification.sql         ← کلاس‌بندی هنرجویان
├── seed-workflow-internship-staff-assignment.sql       ← تخصیص نیروی اداری
└── seed-workflow-internship-grade-submission.sql       ← ثبت نمره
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
node scripts/generate-internship-classification-seed.mjs
node scripts/generate-internship-staff-assignment-seed.mjs
node scripts/generate-internship-grade-submission-seed.mjs
node databases/assessment/03-internship/scripts/_seed-internship-workflow-from-specs.mjs
```

خروجی generator را جایگزین همان فایل `seed-workflow-*.sql` کن. برای timing، محتوای `$flow_spec$` باید با
`specs/.../internship.request.approval.v1.json` هم‌تراز بماند (شامل meta کارتابل).

## قوانین

1. هر فایل `seed-workflow-*.sql` منبع حقیقت همان فلو است — DELETE/INSERT کامل
2. پچ جدا برای نصب تازه لازم نیست؛ seed canonical را مستقیم آپدیت کن
