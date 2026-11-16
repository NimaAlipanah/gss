# مرجع — سرویس محصول

## ساختار معمول سرویس کارورزی

```
services/assessment/03-internship/
  src/
    middleware/auth.ts          # userFromGatewayHeaders
    routes/*.ts                 # Express routers
    lib/*ModuleAccess*.ts       # ACL
    lib/*StatusGuard*.ts        # state machine
    lib/flowCallback*.ts        # callback + business gate
    db/                         # pools read/write
    integrations/               # upstream HTTP (نه DB پلتفرم)
```

## Headerهای Gateway که سرویس می‌خواند

سرویس به cookie اعتماد نمی‌کند برای identity؛ بعد از عبور از Gateway این headerها می‌آیند (نام دقیق را در `middleware/auth.ts` ببین):

- شناسه کاربر
- نقش‌ها (`X-User-Roles` و مشابه)
- organ path / قلمرو

بدون این‌ها mutation را اجرا نکن.

## Module ACL

الگو: سطح `none | read | write` از `app_config` / byRoleSpec، هم‌تراز فرانت ولی **اجباری روی سرور**.

- mutation بدون write → 403
- بخش‌های defaultReadOnly فقط نمایش
- app-manager ممکن است استثنا داشته باشد؛ منطق را از `internshipModuleAccess.ts` الگو بگیر

## نمونه گارد وضعیت (ثبت محل)

از `locationRegistrationStatusGuard.ts`:

- هنرجو فقط از `null|draft|returned` می‌تواند به `draft|submitted` برود.
- وضعیت‌های در حال بررسی / نهایی از فرم هنرجو قابل بازنویسی نیستند.
- نتیجه: `{ ok: true }` یا `{ ok: false, message }` → معمولاً 409

برای هر موجودیت محصول، مجموعهٔ prev/next مجاز را صریح بنویس و تست کن.

## Callback صدور مجوز

`flowCallbackIssuePermit.ts`:

- اگر وضعیت `ISSUED` → idempotent success
- وضعیت‌های منفی نهایی → رد
- مسیر `no_permit` / تأیید سلسله‌مراتبی را از **ردیف آینه DB** بخوان، نه از body callback به‌تنهایی

`flowCallbackAuth.ts`:

- مقایسه `x-internal-secret` با `FLOW_RUNTIME_INTERNAL_SECRET`
- در production بدون secret هشدار / با flag سختگیر متوقف شو

## تست

الگوهای موجود:

- `*.test.ts` کنار lib (node:test یا vitest — با runner سرویس هماهنگ باش)
- mount test برای route (مثلاً `hqAnalyticsAccess.mount.test.ts`)
- حداقل: happy path + bypass

Runner کارورزی: `services/assessment/03-internship/scripts/runTests.mjs` (جدا کردن vitest از node:test).

## پورت و health

- سرویس کارورزی: معمولاً `4012`
- `GET /health` → 200 قبل از اتصال فرانت

## env مرتبط (بدون مقدار واقعی)

```
INTERNSHIP_DATABASE_READ_URL
INTERNSHIP_DATABASE_WRITE_URL
FLOW_RUNTIME_INTERNAL_SECRET
INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET   # اختیاری strict
```

در محصول جدید همان الگو با پیشوند نام ماژول.
