# KMS — ترتیب اجرای SQL در pgAdmin

## ۱) دیتابیس محصول `kms`

1. `kms.schema.sql`
2. `migration/kms.initial.20261202091500.sql` (اگر جدا از schema است)
3. `migration/kms.pg-columns-idempotency.20261202120000.sql`
4. `seed/010-feature-flags.sql`

کاربرهای `kms_read` / `kms_write` را بسازید و در `.env` سرویس بگذارید. سرویس در استارت DDL نمی‌زند (Gate H).

## ۲) دیتابیس SSO

ترتیب: `sso-parts/01` → `02` → `04-role-names.sql` (جزئیات در `sso-parts/README.md`).

## ۳) دیتابیس Base Entity

`sso-parts/03-upro-profiles.sql`

## ۴) دیتابیس `flow_orchestrator`

`flow-data/seed-workflow-kms.sql` (legacy linear)

سپس **v2 قرارداد Runtime**:
`flow-data/seed-workflow-kms-v2-runtime-contract.sql` (workspace `ministry-of-education` از قبل وجود داشته باشد).

## پورت‌ها

| جزء | پورت |
|-----|------|
| سرویس `05-kms` | `4032` |
| MF `05-mf-kms` | `5183` (`/kms/`) |
| Gateway | `4000` |
