---
name: iam-and-roles
description: >-
  Defines IAM app registration, related_roles, role@orgPath, api_access_rules,
  and shell sections. New product app roles in UPRO must be
  apps.<app>.roles.<app>:<role> (for example
  apps.internship.roles.internship:supervisor). Internship's older
  apps.internship.roles.supervisor strings stay as-is and must not be copied.
  Use when adding roles, Gateway API access SQL, frontend sections, or wiring
  APP_NAME to iam_apps for a new product module.
---

# IAM و نقش‌ها

## کی استفاده شود

- ثبت اپ در IAM (`iam_apps`)
- نقش‌های محصول و قلمرو `role@orgPath`
- `api_access_rules` برای Gateway
- sectionهای شل / منو

## اصل

SQL را **جدید و idempotent** روی DB SSO بنویس. فایل‌های `sso-parts` کارورزی **منبع الگو** هستند، محل edit برای اپ دیگر نیستند.

نام اپ = `APP_NAME` فرانت = بخش path در `/api/v1/<app>` و `/api/v1/sso/me/<app>`.

کارورزی: `internship`.

## نام نقش اپ در UPRO (سامانهٔ جدید)

نقش‌های **عمومی** همان‌اند: `roles.admin` و `roles.student`.

نقش **اختصاصی سامانهٔ جدید** را با این الگو در UPRO بساز. ترتیب قطعه‌ها ثابت است:

```
apps.<سامانه>.roles.<سامانه>:<نقش>
```

1. `apps.`
2. نام سامانه
3. `.roles.`
4. دوباره همان نام سامانه
5. `:`
6. نام نقش

مثال اگر کارورزی امروز ساخته می‌شد: `apps.internship.roles.internship:supervisor` (مربی ناظر).

برای سامانهٔ `planning` و نقش `reviewer`: `apps.planning.roles.planning:reviewer`.

این الگو فقط برای سامانه‌ای است که **از این به بعد** می‌سازی. رشته‌های فعلی کارورزی مثل `apps.internship.roles.supervisor` را عوض نکن و برای سامانهٔ جدید کپی نکن.

`related_roles` و `allowed_roles` باید همین رشتهٔ کامل را داشته باشند. `iamRoleBindings` در flow spec هم به همین رشته وصل می‌شود.

## دو خانواده نقش

| خانواده | سامانهٔ جدید | کارورزی موجود (کپی نکن) |
|---------|--------------|-------------------------|
| عمومی UPRO | `roles.admin`, `roles.student` | همان |
| نقش اپ | `apps.<app>.roles.<app>:<role>` | `apps.internship.roles.supervisor` و مشابه، بدون `:` |

`related_roles` روی `iam_apps` مشخص می‌کند کدام نقش‌ها در `/me/<app>` دیده شوند.

قلمرو با پسوند `@<orgPath>` می‌آید (مثلاً مدیر مدرسه: `roles.admin@<schoolOrgPath>`). ACL سرویس باید org path را از session enforce کند؛ فقط داشتن نام نقش کافی نیست.

## ترتیب sso-parts کارورزی (الگو)

از `databases/assessment/03-internship/sso-parts/README.md`:

| # | کار |
|---|-----|
| 01 | `iam_apps` + `related_roles` |
| 02 | `api_access_rules` اصلی محصول |
| 03 | دسترسی flow-runtime |
| 04+ | ruleهای فرعی، role names، shell sections، HQ، impersonation، … |

برای محصول جدید همان ترتیب منطقی را با شماره و نام خودت بساز.

## api_access_rules

- `path_prefix` مثل `/api/v1/<app>`
- `method` معمولاً `*` یا محدودتر
- `allowed_roles` شامل نقش‌های عمومی لازم + نقش‌های اپ
- `is_public = false` مگر endpoint واقعاً عمومی
- INSERT … WHERE NOT EXISTS + UPDATE برای idempotent

الگو: `databases/assessment/03-internship/sso-parts/02-api-access-rules.sql`

Gateway بدون rule مناسب → 403. این لایه جای ACL ماژول داخل سرویس را نمی‌گیرد؛ هر دو لازم‌اند.

## نگاشت معنایی کارورزی (شکل رشته را کپی نکن)

از کامنت‌های `01-iam-app-related-roles.sql`. ستون «موجود» فقط برای فهم کارورزی است. ستون «اگر امروز ساخته می‌شد» شکل درست سامانهٔ جدید است.

| معنا | موجود کارورزی | الگوی جدید |
|------|----------------|------------|
| هنرجو | `roles.student` | `roles.student` |
| مدیر مدرسه | `roles.admin` @ school | `roles.admin` @ school |
| مربی ناظر | `apps.internship.roles.supervisor` | `apps.internship.roles.internship:supervisor` |
| کارشناس کارگاه | `apps.internship.roles.workshop-expert` | `apps.internship.roles.internship:workshop-expert` |
| کارشناس منطقه | `apps.internship.roles.region-expert` | `apps.internship.roles.internship:region-expert` |
| کارشناس استان | `apps.internship.roles.province-expert` | `apps.internship.roles.internship:province-expert` |
| کارشناس ستاد | `apps.internship.roles.hq` | `apps.internship.roles.internship:hq` |

در flow spec سامانهٔ جدید، `iamRoleBindings` کلیدش همان رشتهٔ الگوی جدید است (اسکیل workflow).

## قدم‌ها برای AI

1. `APP_NAME` و لیست نقش‌ها را با تحلیل محصول ثابت کن. هر نقش اپ را `apps.<APP_NAME>.roles.<APP_NAME>:<role>` بنویس.
2. SQL `iam_apps` با `ON CONFLICT DO UPDATE` بنویس.
3. `api_access_rules` برای path محصول (+ flow-runtime اگر لازم).
4. sectionهای شل را جدا و idempotent اضافه کن.
5. ماتریس تست: بدون login → 401؛ بدون rule → 403؛ با rule → 200؛ read-only → mutation 403.

## چک‌لیست تمام‌شدن

- [ ] `iam_apps.name` = `APP_NAME`
- [ ] نقش‌های اپ سامانهٔ جدید دقیقاً `apps.<app>.roles.<app>:<role>` هستند
- [ ] `roles.admin` / `roles.student` در صورت نیاز جدا مانده‌اند و با الگوی `apps.` قاطی نشده‌اند
- [ ] `related_roles` کامل است
- [ ] rule برای `/api/v1/<app>` وجود دارد
- [ ] SQL دوباره‌اجرا خطا نمی‌دهد
- [ ] sso-parts کارورزی edit نشده
- [ ] org-scoped نقش‌ها در سرویس enforce می‌شوند

## ضدالگو

| نکن | بکن |
|-----|-----|
| اعطای همه چیز به `admin` عمومی بدون فکر | لیست نقش صریح |
| فقط بستن دکمه در UI | rule Gateway + ACL سرویس |
| کپی `apps.internship.roles.supervisor` برای سامانهٔ جدید | `apps.<app>.roles.<app>:<role>` |
| کپی path کارورزی برای اپ دیگر | path و نام اپ خودت |
| query جدول IAM از سرویس محصول در runtime | seed SQL + Gateway |

## منابع بیشتر

- [reference.md](reference.md)
- `docs/architecture/proposal-sso-and-access-control.md`
- `docs/PROPOSAL-API-ACCESS-RULES-ORGAN-PATH.md`
