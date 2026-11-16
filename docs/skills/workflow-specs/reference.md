# مرجع — گردش‌کار و فرم

## فلوهای کارورزی (seed)

| فایل seed | موضوع |
|-----------|--------|
| `seed-workflow-internship-timing.sql` | کسب مجوز زمان‌بندی |
| `seed-workflow-internship-location-registration.sql` | ثبت محل |
| `seed-workflow-internship-classification.sql` | کلاس‌بندی |
| `seed-workflow-internship-staff-assignment.sql` | تخصیص نیرو |
| `seed-workflow-internship-grade-submission.sql` | ثبت نمره |

مسیر: `databases/assessment/03-internship/flow-data/`

## Specهای متناظر (نمونه)

| Spec | مسیر تقریبی |
|------|-------------|
| مجوز زمان‌بندی | `runtime/flow-specs/internship.request.approval.v1.json` |
| ثبت محل | `runtime/flow-specs/internship.location.registration.v1.json` |
| فرم درخواست مجوز | `runtime/form-specs/internship.permit.request.form.v1.json` |
| فرم‌های review منطقه/استان/ستاد | `runtime/form-specs/internship.*.review.form.v1.json` |

نسخه‌ها در `index.spec.json` → `flowVersions` / `formVersions`.

## نام نقش در spec سامانهٔ جدید

`iamRoleBindings` کارورزی شکل قدیمی دارد (`apps.internship.roles.hq`). برای محصول جدید:

```json
"iamRoleBindings": {
  "apps.planning.roles.planning:region-expert": "REGION_EXPERT"
}
```

`roles.admin` و `roles.student` همان شکل عمومی UPRO می‌مانند. جزئیات: اسکیل `iam-and-roles`.

## Router مشتق (مجوز)

از meta فلو timing:

| ترکیب | courseRoute تقریبی | مسیر |
|-------|-------------------|------|
| تابستان + خارج هنرستان | `no_permit` | بدون کارتابل کارشناسی؛ صدور مستقیم با گیت سرویس |
| تابستان + داخل هنرستان | `no_hq` | منطقه → استان → صدور |
| ضمن‌سال | `full` | منطقه → استان → ستاد → صدور |

`courseRoute` را از کلاینت به‌عنوان authority نپذیر؛ در سرویس از فیلدهای معتبر recompute کن.

## Integration contracts

`index.spec.json` فیلد `integrationContracts` دارد (مثلاً classification↔staff، classification↔grade). وقتی دو فلو به یک موجودیت وابسته‌اند، قرارداد را صریح نگه دار.

## سرویس‌های پلتفرم مرتبط (RED — فقط مصرف)

| سرویس | پورت معمول کمپین | نقش |
|-------|------------------|------|
| flow-runtime | 4021 | اجرای instance و callback |
| flow-admin | 4022 | مدیریت تعریف |
| flow-monitor | 4023 | پایش |

استودیو فرانت: `3020` — برای طراحی؛ امنیت side-effect در سرویس محصول است.

## Generator (اختیاری)

از README flow-data:

```
node scripts/generate-internship-*-seed.mjs
node databases/assessment/03-internship/scripts/_seed-internship-workflow-from-specs.mjs
```

برای محصول جدید یا generator مشابه بساز یا seed را دستی از JSON هم‌تراز کن؛ خروجی نهایی همان `seed-workflow-*.sql` است.

## تست‌های مرتبط در سرویس

- `flowCallbackAuth.test.ts`
- `flowCallbackIssuePermit.test.ts`
- `flowCallbacks.mount.test.ts`
- گاردهای وضعیت موجودیت (location، workplace experience، …)
