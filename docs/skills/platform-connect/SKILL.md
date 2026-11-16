---
name: platform-connect
description: >-
  Lists allowed Platform Touch wiring (gateway proxy, shell route, workspace)
  without editing RED platform code. Use when a product module needs Gateway,
  Shell, or shared package connection, or when tempted to modify
  services/general or gateway middleware.
---

# اتصال پلتفرم (پیشنهاد بده، edit نکن)

## کی استفاده شود

- محصول به proxy گیت‌وی یا route شل نیاز دارد
- می‌خواهی `services/general` یا middleware گیت‌وی را عوض کنی
- secret مشترک flow-runtime / سرویس محصول

## قانون

بدون عبارت صریح کاربر مبنی بر **Platform Touch**:

- `services/general/**` را edit نکن
- `apps/gateway/src/middleware/**` و `apps/gateway/src/lib/**` را edit نکن
- برای راحتی ماژول، پلتفرم را refactor نکن

به‌جایش: فهرست فایل برای PR جدا با branch `platform/<desc>`.

## YELLOW — حداکثر حدود ۵ فایل

| فایل | تغییر معمول |
|------|-------------|
| `apps/gateway/src/config/services.ts` | +۱ entry proxy به سرویس محصول |
| `apps/shell/src/frontendUrls.ts` | +۱ URL میکروفرانت |
| `apps/shell/src/routes.tsx` | +۱ route |
| root `package.json` | workspace + اسکریپت `dev:*` |
| SQL جدید idempotent در `databases/` یا `sso-parts` ماژول | IAM / rules — فایل **جدید** |

Seedهای موجود SSO/کارورزی را patch نکن.

## RED — ممنوع در PR محصول

| مسیر | دلیل |
|------|------|
| `services/general/**` | SSO، IAM، base-entity، flow-* هسته |
| `apps/gateway/src/middleware/**` | access control مرکزی |
| `apps/gateway/src/lib/**` | کتابخانه گیت‌وی |
| import مستقیم از کد `services/general` داخل سرویس محصول | به‌جای آن HTTP / package |

## env مشترک (بدون مقدار واقعی)

| متغیر | کجا |
|-------|-----|
| `FLOW_RUNTIME_INTERNAL_SECRET` | flow-runtime **و** سرویس محصول — یکسان |
| `APP_NAME` | MF = نام `iam_apps` |
| `VITE_*` / API base | فقط از طریق Gateway در مرورگر |

Secret را در docs/skills یا commit مثال واقعی ننویس.

## قدم‌های AI وقتی wiring لازم است

1. کار GREEN را تمام کن (سرویس + SQL جدید + تست).
2. یک بخش «Platform Touch پیشنهادی» با لیست فایل و diff مفهومی بنویس.
3. پیاده‌سازی YELLOW را انجام نده مگر کاربر صریحاً بخواهد.
4. اگر کاربر Platform Touch گفت: PR جدا، کوچک، بدون refactor اضافی.

## چک‌لیست تمام‌شدن (محصول)

- [ ] diff محصول فاقد فایل RED است
- [ ] نیاز wiring به‌صورت فهرست جدا مستند شده
- [ ] SQL IAM فایل جدید است
- [ ] secret فلو در هر دو سرویس نام برده شده (بدون مقدار)

## ضدالگو

| نکن | بکن |
|-----|-----|
| «فعلاً middleware را عوض می‌کنم» | SQL rule جدید + PR platform |
| کپی کلاس از `00-sso` به سرویس محصول | فراخوانی HTTP Gateway/SSO |
| یک PR غول‌آسا GREEN+RED | دو PR |

## منابع بیشتر

- [reference.md](reference.md)
- `.cursor/rules/platform-readonly.mdc`
- `docs/onboarding-product-integration-playbook.md` — ضمیمه Platform Touch Protocol
- اسکیل‌های `product-architecture` و `iam-and-roles`
