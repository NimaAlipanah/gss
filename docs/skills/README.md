# اسکیل‌های معماری بک‌اند (الگوی کارورزی)

این پوشه بستهٔ اسکیل برای AI است تا سامانهٔ جدید را مثل کارورزی بسازد: سرویس محصول، DB اختصاصی، IAM، فلو/فرم، و اتصال محدود به پلتفرم.

مرجع طلایی کد است، نه این متن‌ها. اسکیل مسیر و قانون می‌دهد؛ جزئیات را از فایل‌های الگوی کارورزی بخوان.

## محدوده

| داخل این بسته | بیرون از این بسته |
|---|---|
| بک‌اند سرویس محصول | UI کامل / طراحی فرانت |
| DB محصول + migration + seed | refactor پلتفرم (`services/general/**`) |
| IAM / نقش / `api_access_rules` | edit مستقیم gateway middleware/lib |
| flow/form spec + callback گیت | کپی کردن کل کارورزی به‌جای الگوی جدید |
| پیشنهاد Platform Touch | | 

نقطهٔ اتصال فرانت فقط نام برده می‌شود: `frontends/assessment/03-mf-internship/src/legacy/legacyGateway.ts` (الگو B). جزئیات UI در اسکیل‌های فرانت جدا می‌آید.

## سه نوع قانون

AI نباید همه را یک لایه ببیند:

1. **قانون کسب‌وکار / وضعیت** — روی DB محصول، داخل سرویس (state machine، eligibility، مبلغ).
2. **قانون مسیریابی گره** — داخل flow spec (router، `courseRoute`، branch).
3. **قانون دسترسی API** — داخل IAM (`api_access_rules` + نقش‌ها). نقش اپ سامانهٔ **جدید** در UPRO: `apps.<سامانه>.roles.<سامانه>:<نقش>` (مثلاً `apps.internship.roles.internship:supervisor`). نقش‌های عمومی `roles.admin` و `roles.student` عوض نمی‌شوند. رشته‌های فعلی کارورزی (`apps.internship.roles.supervisor`) را برای سامانهٔ جدید کپی نکن.

فرم کنار فلو است. instance فلو در `flow_orchestrator` است؛ سرویس محصول ردیف آینه در DB خودش دارد.

## ترتیب خواندن

1. [product-architecture](product-architecture/SKILL.md) — قلمرو سبز/زرد/قرمز و نقشهٔ پوشه
2. [product-service](product-service/SKILL.md) — route، auth header، ACL، fail-closed
3. [product-database](product-database/SKILL.md) — schema، migration، seed
4. [iam-and-roles](iam-and-roles/SKILL.md) — اپ IAM، نقش، api_access_rules
5. [workflow-specs](workflow-specs/SKILL.md) — flow/form، seed، callback
6. [platform-connect](platform-connect/SKILL.md) — wiring زرد: پیشنهاد بده، edit نکن

## نقشهٔ کارورزی (الگو)

```
services/assessment/03-internship/          ← سرویس محصول
frontends/assessment/03-mf-internship/      ← MF (الگو B)
databases/assessment/03-internship/
  internship.schema.sql                     ← DDL محصول
  migration/                                ← پچ idempotent
  seed/                                     ← دادهٔ محصول
  sso-parts/                                ← IAM روی DB SSO
  flow-data/                                ← seed فلو روی flow_orchestrator
specs/medu-apps/education/internship/       ← index + runtime flow/form
```

Playbook کلی: [docs/onboarding-product-integration-playbook.md](../onboarding-product-integration-playbook.md)

## نحوهٔ استفاده برای AI

1. اسکیل مربوط به کار جاری را با `SKILL.md` بخوان.
2. اگر جزئیات مسیر لازم شد، همان پوشهٔ `reference.md` را بخوان (یک سطح پایین‌تر).
3. قبل از پیاده‌سازی، فایل الگوی کارورزی را باز کن؛ الگو بگیر، کپی کور نکن.
4. فقط GREEN را edit کن؛ برای YELLOW فهرست Platform Touch بده.

## شاخه و ریپو

این فایل‌ها داخل ریپوی `integrated-system-campaign` هستند. پوشهٔ `integrated-systems` پروژهٔ دیگری است و نباید برای این اسکیل‌ها لمس شود.
