---
name: product-service
description: >-
  Builds product Express/Node services like internship: gateway headers, module
  ACL, ownership/IDOR, status state machines, strip client bypass fields, and
  fail-closed mutations. Use when adding routes, access checks, payment/finalize
  gates, or backend API security for an assessment product module.
---

# سرویس محصول (fail-closed)

## کی استفاده شود

- route یا mutation جدید در `services/assessment/NN-*`
- ACL ماژول، IDOR، state machine وضعیت
- پرداخت، finalize، صدور مجوز، یا هر side-effect

## اصل

هرگز از body/query کلاینت برای authority اعتماد نکن. کلاینت hint می‌دهد؛ سرور از DB / catalog / policy / session derive می‌کند.

## چک‌لیست اجباری هر mutation (POST/PUT/PATCH/DELETE)

1. **Auth** — بعد از `userFromGatewayHeaders` (نه قبل). استثنا: flow callback با secret جدا.
2. **Module ACL** — `assertModuleWriteAccess` / معادل territory/manager scope.
3. **Ownership / IDOR** — مالک، مدرسه، یا expert territory.
4. **State machine** — transition فقط از وضعیت فعلی DB.
5. **Authoritative validation** — catalog/policy/inquiry قبل از side-effect.
6. **Strip client meta** — `status`, `*_bypass`, `total_cost`, workflow forged state، فیلدهای `_…`.
7. **تست** — یک happy path شبیه UI + یک bypass که باید 403/409 بدهد.

## فیلدهایی که نباید trust شوند

| نوع | رفتار سرور |
|-----|------------|
| `status`, `payment_status`, `manager_approved`, `isLocked`, `gateOk`, `*_bypass` | نادیده / strip / derive از state machine |
| `total_cost`, `cost`, `paid_amount`, `action`, `courseRoute` | normalize + recompute از catalog/policy |
| `managerName`, `school`, `region`, `province`, territory | از session + org path + base-entity |
| inquiry snapshot | re-fetch سرور؛ کلاینت فقط hint |
| `flowKey`, `applicant_type`, eligibility flags | re-validate با student context / policy |

```typescript
// BAD
await save({ status: req.body.status, total_cost: req.body.totalCost });

// GOOD
const clean = stripClientBypassFields(req.body);
const normalized = validateAndNormalize(catalog, clean.courses);
await save({ status: deriveStatus(action), total_cost: normalized.totalCost });
```

## الگوهای کارورزی (بخوان، کپی کور نکن)

| موضوع | فایل |
|-------|------|
| خواندن user از Gateway | `services/assessment/03-internship/src/middleware/auth.ts` |
| ACL ماژول read/write | `services/assessment/03-internship/src/lib/internshipModuleAccess.ts` |
| گارد وضعیت ثبت محل | `.../lib/locationRegistrationStatusGuard.ts` |
| گارد وضعیت تجربه محل | `.../lib/workplaceExperienceStatusGuard.ts` |
| گیت صدور مجوز از آینه DB | `.../lib/flowCallbackIssuePermit.ts` |
| auth callback فلو | `.../lib/flowCallbackAuth.ts` |

Base Entity فقط با HTTP client / `packages/base-entity-client` — **نه** query مستقیم به DB آن و **نه** import از `services/general`.

## پرداخت و side-effect

- مبلغ از ردیف DB تازه (`total_cost - paid_amount`)، نه body.
- قبل از markPaid: گیت سبد + تطبیق مبلغ درگاه.
- QR/رسید: verify سرور با secret اختصاصی env.

## Flow callback

- Mount قبل از auth کاربر فقط با **هر دو**:
  1. `verifyFlowRuntimeInternalSecret` / `x-internal-secret`
  2. business gate روی آینه DB (مثل `evaluateIssuePermitEligibility`)
- idempotent و fail-closed.
- `continueOnError: true` در spec ≠ امنیت.
- `FLOW_RUNTIME_INTERNAL_SECRET` یکسان بین flow-runtime و سرویس محصول.

## قدم‌ها برای AI

1. لیست endpointهای لازم را از فرانت/mock بگیر.
2. برای هر mutation چک‌لیست بالا را پیاده کن.
3. گارد وضعیت را تابع خالص + تست واحد بنویس.
4. یک تست bypass (مثلاً `status=approved` در body) اضافه کن که رد شود.
5. اگر فقط read است، write را در ACL ببند و با نقش read-only تست کن.
6. مقایسهٔ نقش اپ را با رشتهٔ UPRO سامانهٔ جدید انجام بده: `apps.<app>.roles.<app>:<role>`. شکل `apps.internship.roles.supervisor` را فقط اگر خود کارورزی را دست می‌زنی نگه دار.

## چک‌لیست تمام‌شدن

- [ ] هیچ فیلد authority از client persist نشده
- [ ] bypass payload در تست رد می‌شود (403/409)
- [ ] GET `:id` IDOR ندارد
- [ ] finalize/pay/issue دارای گیت سرور است
- [ ] payload شبیه UI در تست پاس می‌شود
- [ ] پلتفرم RED لمس نشده

## ضدالگو

| نکن | بکن |
|-----|-----|
| `canWrite` فقط در فرانت | همان گیت در سرویس |
| secret خالی در prod برای callback | fail-closed / strict flag |
| import از `services/general` | HTTP به سرویس پلتفرم |
| `--test-force-exit` برای بستن redis | `closeRedis` در `after` hook |

## منابع بیشتر

- [reference.md](reference.md)
- `.cursor/rules/product-api-security-fail-closed.mdc`
- `.cursor/rules/internship-module-read-write-access.mdc`
