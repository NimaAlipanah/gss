# دیتابیس سامانه کارورزی / کارآموزی (internship)

منبع حقیقت همهٔ SQLهای محصول **کارورزی** زیر این پوشه است.

هم‌تراز با: `services/assessment/03-internship/` و `frontends/assessment/03-mf-internship/`

## معماری

| پوشه / فایل | دیتابیس هدف | محتوا |
|-------------|-------------|--------|
| `internship.schema.sql` | `internship` | **نسخهٔ اولیه / اسکیمای کامل** (نصب تازه) |
| `migration/` | `internship` | مایگریشن‌های افزایشی (با timestamp) |
| `sso-parts/` | SSO / IAM | اپ، نقش، section، api_access — upsert |
| `flow-data/` | `flow_orchestrator` | domain + form_specs + flow_specs |
| `seed/` | `internship` / SSO / base_entity | دادهٔ نمونهٔ پایلوت/dev |
| `scripts/` | — | تولید seed فلو از اسپک |

```
databases/assessment/03-internship/
├── README.md
├── internship.schema.sql       ← baseline کامل
├── sso-parts/
├── migration/                  ← تغییرات اسکیما با timestamp
├── flow-data/
│   └── patches/                ← تغییرات تدریجی فلو با timestamp
├── seed/
└── scripts/
```

### قراردادهای مهم

1. **نصب تازه = فقط `internship.schema.sql`** — سپس مایگریشن‌های `migration/` به ترتیب timestamp در صورت نیاز روی DB قدیمی.
2. **کاتالوگ SSO = upsert** بدون DELETE.
3. **Migration جدید** فقط با نام‌گذاری timestampدار (پایین).
4. **seed** جایگزین schema/sso نیست.
5. مسیرهای قدیمی در `databases/*.sql` فقط **shim** با `\ir` هستند — منبع حقیقت همین پوشه است.

## نام‌گذاری فایل‌های جدید (اجباری)

### مایگریشن اسکیما (`migration/`)

```
internship.<شرح-کوتاه-انگلیسی>.<YYYYMMDDHHmmss>.sql
```

مثال: `internship.add-daily-reports-status.20260729140000.sql`

### پچ فلو (`flow-data/patches/`)

```
internship.flow.<شرح-کوتاه>.<YYYYMMDDHHmmss>.sql
```

مثال: `internship.flow.staff-assignment-v10-pending-region-edit.20260806153400.sql`

## نصب تازه (greenfield)

```bash
createdb internship
psql -d internship -f databases/assessment/03-internship/internship.schema.sql

# SSO — به ترتیب 01 … 13 روی sso_runtime (یا sso)
psql -d sso_runtime -f databases/assessment/03-internship/sso-parts/01-iam-app-related-roles.sql
# … تا 13
# یا یک‌جا:
psql -d sso_runtime -f databases/sso-internship-dynamic-iam-deploy.sql

# فلوها
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-timing.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-classification.sql
psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-staff-assignment.sql
```

هم‌تراز runtime: `services/assessment/03-internship/src/db/readWritePools.ts` (+ `index.ts`).

## سرور / production

اسکیما را **یک‌بار** با نقش DBA اعمال کنید (`internship.schema.sql` + در صورت DB قدیمی، فایل‌های `migration/` به ترتیب timestamp). سرویس را با نقش اپ بدون `CREATEDB` بالا بیاورید.

در لوکال و سرور، **دو URL متفاوت** اجباری است. خواندن با نقش Read و نوشتن/تراکنش با نقش Write انجام می‌شود. URL یکسان، `INTERNSHIP_DATABASE_URL` و `INTERNSHIP_DB_*` سرویس را بالا نمی‌آورند.

```
INTERNSHIP_DATABASE_READ_URL=postgresql://internship_read:...@db-host:5432/internship
INTERNSHIP_DATABASE_WRITE_URL=postgresql://internship_write:...@db-host:5432/internship
```

`query()` دستور SELECT را روی Read و DDL/DML را روی Write می‌فرستد. `pool.connect()` و تراکنش‌ها همیشه Write هستند.

سرویس کارورزی DDL استارت، ساخت دیتابیس، یا مایگریشن خودکار اجرا نمی‌کند. اسکیما فقط از این پوشه با نقش DBA اعمال می‌شود.

## تاریخچهٔ تغییرات معماری

| تاریخ | تغییر |
|-------|--------|
| 2026-07-29 | پوشه‌بندی canonical: `databases/assessment/03-internship/` مثل `08-planning` |
| 2026-07-29 | مایگریشن‌ها و پچ‌های فلو با timestamp؛ shim در ریشهٔ `databases/` |
