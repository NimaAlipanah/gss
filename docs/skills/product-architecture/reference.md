# مرجع — معماری محصول

## الگوی زنده: کارورزی

| لایه | مسیر |
|------|------|
| سرویس | `services/assessment/03-internship/` |
| MF | `frontends/assessment/03-mf-internship/` |
| legacy bridge | `frontends/assessment/03-mf-internship/src/legacy/legacyGateway.ts` |
| schema | `databases/assessment/03-internship/internship.schema.sql` |
| SSO parts | `databases/assessment/03-internship/sso-parts/` |
| flow seeds | `databases/assessment/03-internship/flow-data/` |
| product seeds | `databases/assessment/03-internship/seed/` |
| specs | `specs/medu-apps/education/internship/` |
| index spec | `specs/medu-apps/education/internship/index.spec.json` |

## الگو A در برابر B (فرانت)

| اگر | الگو | مرجع |
|-----|------|------|
| فرم spec-driven / wizard | A — FlowWizard | در ریپوی کامل IS: `02-student-pre-registration` (در کمپین ممکن است نباشد) |
| فرانت prototype آماده | B — `legacyGateway` | `03-mf-internship` |

اصل الگو B: UI prototype برای «امنیت» edit نمی‌شود؛ bridge + بک‌اند authoritative است.

## لایه‌های درخواست

```
کاربر → Shell → MF → Gateway (:4000)
  → session Redis
  → api_access_rules (SSO)
  → proxy + X-User-* headers
  → Business Service (:40xx)
  → PostgreSQL اپ
```

Gateway health: `http://localhost:4000/health`

## Platform Touch — فهرست پیشنهادی معمول

حداکثر حدود ۵ فایل در PR جدا با branch `platform/<desc>`:

1. `apps/gateway/src/config/services.ts` — یک entry proxy
2. `apps/shell/src/frontendUrls.ts`
3. `apps/shell/src/routes.tsx`
4. root `package.json` — workspace + dev script
5. در صورت نیاز env نمونه / compose کمپین (بدون secret واقعی)

SQL جدید idempotent در `databases/` یا `databases/assessment/NN-*/sso-parts/` — **هرگز** edit seed موجود کارورزی/SSO مشترک.

## قوانین Cursor مرتبط

| Rule | نقش |
|------|-----|
| `.cursor/rules/platform-readonly.mdc` | RED zone |
| `.cursor/rules/product-integration-sandbox.mdc` | GREEN sandbox |
| `.cursor/rules/product-api-security-fail-closed.mdc` | mutation fail-closed |
| `.cursor/rules/internship-module-read-write-access.mdc` | module ACL کارورزی |

## کمپین در برابر نصب کامل

| موضوع | کمپین | معنی برای اسکیل |
|-------|--------|-----------------|
| DBها | `campaign_*` | فقط محیط بوت‌کمپ؛ الگوی محصول همچنان DB اختصاصی است |
| نصب | `npm run campaign:setup` | schema/seed کمپین را با SQL محصول قاطی نکن |
| پورت‌ها | README ریشه | سرویس کارورزی معمولاً `:4012`، MF `:3022` |
