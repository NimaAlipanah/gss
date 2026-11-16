---
name: workflow-specs
description: >-
  Designs flow specs, form specs, flow_orchestrator seeds, product DB mirrors,
  and fail-closed flow callbacks using internship runtime specs. Use when
  creating workflows, review kartabls, routers, form JSON, seed-workflow SQL,
  or task.send callbacks for product side-effects.
---

# گردش‌کار، فرم و callback

## کی استفاده شود

- تعریف فرآیند چندمرحله‌ای با کارتابل
- form spec کنار فلو
- seed روی `flow_orchestrator`
- callback `task.send` برای صدور/finalize

## سه لایه (قاطی نکن)

| لایه | کجا | چه کاری |
|------|-----|---------|
| Spec JSON | `specs/medu-apps/.../runtime/` | تعریف فلو/فرم برای انسان و generator |
| Seed SQL | `databases/.../flow-data/seed-workflow-*.sql` | منبع حقیقت نصب در `flow_orchestrator` |
| آینه محصول | DB سرویس + گیت در کد | وضعیت کسب‌وکار و side-effect |

Instance اجرا در flow-runtime ساخته می‌شود. سرویس محصول قبل از side-effect آینهٔ خودش را چک می‌کند.

فرم لایهٔ جدا برای «معماری بک‌اند» نیست؛ JSON فرم کنار همان فلو است و در seed می‌نشیند.

## ساختار spec کارورزی

```
specs/medu-apps/education/internship/
  index.spec.json
  runtime/
    flow-specs/*.json
    form-specs/*.json
    presentation-specs/   # اختیاری
    *integration*.json    # قرارداد بین فلوها
```

Schema اعتبارسنجی: `specs/meta/spec-schema/`  
(`flow-spec.schema.json`, `form-spec.schema.json`, …)

## محتوای مهم flow spec

الگو: `runtime/flow-specs/internship.request.approval.v1.json`

- `key`, `version`, `domain`, `initialNode`, `terminalNodes`
- `nodes` / branches / router
- `meta.roles` و `meta.iamRoleBindings`
- برای سامانهٔ جدید کلید `iamRoleBindings` باید `apps.<app>.roles.<app>:<role>` باشد (اسکیل `iam-and-roles`). رشته‌های فعلی کارورزی مثل `apps.internship.roles.region-expert` را کپی نکن.
- `meta.kartablModuleIds` / review policy keys
- فیلد مشتق برای روتر ساده (در کارورزی: `courseRoute` از `periodType` + `locationScope`)
- اعلان‌ها / SLA / recallPolicy در meta — پیاده‌سازی recall در سرویس

موتور روتر معمولاً شرط ساده `key == value` دارد؛ فیلد مشتق را در سرویس/فرم هنگام submit بگذار.

## Form spec

الگو: `runtime/form-specs/internship.permit.request.form.v1.json`

- `key`, `name`, `spec.sections[]`
- field types، required، repeatable sections
- با نسخهٔ ثبت‌شده در `index.spec.json` → `formVersions` هم‌تراز بمان

UI ممکن است هنوز legacy باشد؛ form spec قرارداد و seed است، نه الزاماً رندر کامل.

## Seed flow-data

از `databases/assessment/03-internship/flow-data/README.md`:

- هر `seed-workflow-*.sql` منبع حقیقت همان فلو است (DELETE/INSERT کامل)
- برای نصب تازه پچ جدا لازم نیست؛ seed canonical را آپدیت کن
- generatorها در scripts محتوا را از spec می‌سازند؛ خروجی را جایگزین همان seed کن

فلوهای نمونه کارورزی: timing (مجوز)، location registration، classification، staff assignment، grade submission.

## Callback و side-effect

1. flow-runtime به سرویس محصول `task.send` می‌زند با header secret.
2. سرویس `verifyFlowRuntimeInternalSecret` را رد کند → 401.
3. **علاوه بر secret**، گیت بیزینسی روی آینه DB (مثل `evaluateIssuePermitEligibility`).
4. نتیجه idempotent: تکرار ISSUED دوباره موفق بدون دوباره‌کاری مضر.
5. `continueOnError` در spec جای این گیت را نمی‌گیرد.

کد الگو:

- `services/assessment/03-internship/src/lib/flowCallbackAuth.ts`
- `services/assessment/03-internship/src/lib/flowCallbackIssuePermit.ts`
- `services/assessment/03-internship/src/routes/flowCallbacks.ts`

## قدم‌ها برای AI

1. مراحل انسانی و نقش هر گره را از تحلیل بنویس.
2. flow JSON + formهای هر گره را بساز؛ با schema چک کن.
3. `index.spec.json` نسخه‌ها و entityCore مرتبط را به‌روز کن.
4. seed SQL برای `flow_orchestrator` تولید/بنویس.
5. جدول آینه + گارد وضعیت در سرویس.
6. callback فقط برای side-effect نهایی با secret + business gate.
7. تست: مسیر UI، رد transition غیرمجاز، تکرار callback idempotent، callback بدون secret → 401.

## چک‌لیست تمام‌شدن

- [ ] flow/form با schema معتبرند
- [ ] seed با spec هم‌تراز است
- [ ] `iamRoleBindings` سامانهٔ جدید با `apps.<app>.roles.<app>:<role>` یکی است
- [ ] آینه DB و state machine در سرویس هست
- [ ] callback secret + business gate دارد
- [ ] `FLOW_RUNTIME_INTERNAL_SECRET` بین سرویس‌ها یکسان است

## ضدالگو

| نکن | بکن |
|-----|-----|
| فقط `ok: true` از موتور برای صدور | گیت روی آینه DB |
| وضعیت نهایی را از formData کلاینت بگیر | derive در سرویس |
| edit seed کارورزی برای اپ دیگر | seed جدید با key خودت |
| فرم را «سیستم قوانین» جدا فرض کن | فرم = ورودی گره فلو |

## منابع بیشتر

- [reference.md](reference.md)
- `specs/meta/spec-schema/README.md`
- `databases/assessment/03-internship/flow-data/README.md`
