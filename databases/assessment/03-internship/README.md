# دیتابیس کارورزی (internship)

راهنمای راه‌اندازی اولیه برای محیط dev / staging.

---

## ساختار

```
databases/assessment/03-internship/
│
├── internship.schema.sql   ← ① اسکیما کامل (شامل جداول گواهینامه)
│
├── sso-parts/          ← ② نقش‌ها و دسترسی‌ها (روی SSO DB) — به ترتیب اجرا کن
│
├── flow-data/          ← ③ فلوها (روی flow_orchestrator DB)
│   └── seed-workflow-internship-*.sql
│
└── seed/               ← ④ داده اولیه (روی internship DB)
    ├── internship-seed-major-internship-catalog-data.sql    ← لازم
    ├── internship-seed-internship-course-catalog-data.sql   ← لازم
    └── ...  (فایل‌های اختیاری فاز لانچ)
```

> **فولدر `scripts/`** برای تولید خودکار seed از spec است — برای راه‌اندازی نیازی نیست.

---

## راه‌اندازی اولیه — مرحله به مرحله

### ① اسکیما
```bash
createdb internship
psql -d internship -f databases/assessment/03-internship/internship.schema.sql
```

### ② SSO — نقش‌ها و دسترسی‌ها
```bash
for f in databases/assessment/03-internship/sso-parts/*.sql; do
  psql -d sso_runtime -f "$f"
done
```

### ③ فلوها
```bash
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-timing.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-classification.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-staff-assignment.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-grade-submission.sql
```

### ④ داده اولیه
```bash
psql -d internship -f databases/assessment/03-internship/seed/internship-seed-major-internship-catalog-data.sql
psql -d internship -f databases/assessment/03-internship/seed/internship-seed-internship-course-catalog-data.sql
```

---

## متغیرهای محیطی سرویس

```env
INTERNSHIP_DATABASE_READ_URL=postgresql://internship_read:...@localhost:5432/internship
INTERNSHIP_DATABASE_WRITE_URL=postgresql://internship_write:...@localhost:5432/internship
```

---

## چرا سه دیتابیس جداست؟

| دیتابیس | چیست |
|---------|------|
| `internship` | داده اصلی سامانه — کلاس، ثبت محل، نمره، ... |
| `sso_runtime` | نقش‌ها، بخش‌های منو، دسترسی API |
| `flow_orchestrator` | تعریف فلو و فرم‌ها |
