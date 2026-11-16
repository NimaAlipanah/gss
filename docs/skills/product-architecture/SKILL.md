---
name: product-architecture
description: >-
  Maps GREEN/YELLOW/RED zones and monorepo layout for a new product module
  modeled on internship. Use when scaffolding a new assessment service, deciding
  folder paths, splitting product vs platform PRs, or designing backend
  architecture for a Medu product on this campaign monorepo.
---

# معماری محصول (الگوی کارورزی)

## کی استفاده شود

- محصول جدید در `services/assessment/NN-*` می‌سازی.
- نمی‌دانی چه چیزی محصول است و چه چیزی پلتفرم.
- می‌خواهی وضعیت کسب‌وکار را از گردش فلو جدا کنی.

## اصل طلایی

UI و DevTools فقط UX هستند. تصمیم بیزینسی، وضعیت، مبلغ، eligibility و authority فقط روی سرور با دادهٔ authoritative (DB محصول، catalog، inquiry، flow-runtime، org path session).

کارورزی نمونهٔ درست است؛ آن را **الگو** بگیر، کل ماژول را کپی نکن.

## قلمروها

| Zone | مسیر نمونه | کار مجاز |
|------|-----------|----------|
| GREEN | `services/assessment/NN-*`, `frontends/assessment/NN-mf-*`, `databases/assessment/NN-*`, `specs/medu-apps/.../<product>/` | سرویس، route، DB، تست، SQL جدید |
| YELLOW | `apps/gateway/src/config/services.ts`, `apps/shell/src/routes.tsx`, `frontendUrls.ts`, root `package.json` | wiring محدود در **PR جدا** |
| RED | `services/general/**`, `apps/gateway/src/middleware/**`, `apps/gateway/src/lib/**` | بدون «Platform Touch» صریح ممنوع |

```
PR محصول = فقط GREEN
Platform Touch = جدا، کوچک، حداکثر حدود ۵ فایل YELLOW
هرگز refactor پلتفرم برای راحتی ماژول جدید
```

## قرارداد پوشهٔ محصول جدید

```
services/assessment/NN-<name>/
frontends/assessment/NN-mf-<name>/
databases/assessment/NN-<name>/
  <name>.schema.sql
  migration/
  seed/
  sso-parts/          # SQL برای DB SSO — فایل جدید
  flow-data/          # اگر workflow دارد
specs/medu-apps/<domain>/<name>/
  index.spec.json
  runtime/flow-specs/
  runtime/form-specs/
```

نام IAM اپ (`iam_apps.name`) باید با `APP_NAME` فرانت یکی باشد. در کارورزی: `internship`.

نقش اپ سامانهٔ جدید را `apps.<APP_NAME>.roles.<APP_NAME>:<role>` بنویس. شکل قدیمی کارورزی (`apps.internship.roles.supervisor`) فقط برای همان سامانه است. جزئیات در اسکیل `iam-and-roles`.

## تقسیم مسئولیت وضعیت

| موضوع | کجا |
|-------|-----|
| وضعیت پرونده محصول (draft/submitted/approved/…) | DB محصول + گارد در سرویس |
| گره فعلی گردش (region_review → …) | flow-runtime / `flow_orchestrator` |
| آینه برای UI و گیت side-effect | ردیف DB محصول + callback با گیت بیزینسی |
| چه کسی API را بزند | IAM `api_access_rules` |
| چه ماژولی write دارد | `app_config` / module ACL در سرویس |

موتور فلو گره را جلو می‌برد؛ **صدور مجوز / finalize / pay** را بدون گیت روی آینهٔ DB انجام نده.

## پنج فاز (خلاصه)

1. **Scaffold** — کپی ساختار سبز، rename پورت/نام/DB، بدون لمس پلتفرم
2. **Backend** — routes + ACL + schema
3. **Connect** — SQL IAM + flow seed (فایل جدید) + پیشنهاد Platform Touch
4. **Frontend** — bridge (`legacyGateway` الگو B یا FlowWizard الگو A)
5. **Verify** — health، 401/403/200، mutation read-only → 403، SQL idempotent

جزئیات فازها: [docs/onboarding-product-integration-playbook.md](../../onboarding-product-integration-playbook.md)

## قدم‌ها برای AI

1. نام ماژول، شماره `NN`، دامنهٔ spec، و نیاز به فلو را مشخص کن.
2. فقط مسیرهای GREEN را برای پیاده‌سازی پیشنهاد/ایجاد کن.
3. اگر proxy یا route شل لازم است، فهرست فایل YELLOW را برای PR جدا بنویس؛ پیاده نکن مگر کاربر صریحاً Platform Touch بخواهد.
4. اسکیل بعدی را بر اساس کار انتخاب کن: سرویس، DB، IAM، یا workflow.

## چک‌لیست تمام‌شدن

- [ ] پوشه‌های GREEN تعریف شده‌اند
- [ ] هیچ فایل RED در diff محصول نیست
- [ ] `APP_NAME` / نام IAM / path API یکسان است
- [ ] وضعیت محصول از circulation فلو جدا توضیح داده شده
- [ ] مرجع کد کارورزی برای هر لایه مشخص است

## ضدالگو

| نکن | بکن |
|-----|-----|
| edit `services/general/**` | HTTP client / SQL seed جدید |
| query مستقیم DB SSO از سرویس محصول | seed روی SSO + rule Gateway |
| اعتماد به `status` از body کلاینت | derive از state machine DB |
| یک PR مخلوط GREEN+refactor پلتفرم | دو PR: محصول و Platform Touch |

## منابع بیشتر

- مسیرها و جدول مرجع: [reference.md](reference.md)
- امنیتی fail-closed: `.cursor/rules/product-api-security-fail-closed.mdc`
- پلتفرم فقط‌خواندنی: `.cursor/rules/platform-readonly.mdc`
