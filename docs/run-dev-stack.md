# راه‌اندازی محیط توسعه (dev stack)

این سند مکمل بخش «اجرای پروژه» در [README.md](../README.md) است و برای اجرای همزمان سرویس‌ها و میکروفرانت‌ها با `npm run dev:stack` نوشته شده است.

## دستور پایه

از ریشهٔ ریپو:

```bash
npm install
npm run dev:kill-ports && npm run dev:stack
```

برای **پیش‌ثبت‌نام / شاهد / مدرسه** (بدون Spec Runtime دمو):

```bash
npm run dev:kill-ports && npm run dev:stack:prereg
```

- **`dev:kill-ports`**: پورت‌های متداول dev (شامل Gateway، سرویس‌ها و Viteها) را آزاد می‌کند؛ در صورت تداخل پورت، قبل از stack اجرا کنید.
- **`dev:stack`**: هم **`dev:services`** (Gateway، SSO، IAM، سرویس‌های کسب‌وکاری، **idp-spec-runtime-demo** روی پورت **3015** و …) و هم **`dev:frontends`** (Shell، میکروفرانت‌ها) را بالا می‌آورد.
- **`dev:stack:prereg`**: همان stack بدون سرویس/میکروفرانت Spec Runtime — برای جلوگیری از خطای `mariadb` ESM یا پلاگین Git نساخته‌شده.

**قبل از `dev:stack` کامل** (اگر به idp-spec-runtime نیاز دارید): یک‌بار `npm run build:plugin:integration-git` را اجرا کنید. Gateway و idp-spec-runtime با **`tsx watch`** بالا می‌آیند (نه `ts-node-dev`).

سلامت Gateway: `GET http://localhost:4000/health`.

## Spec Runtime دمو (ویرایشگر / رندر جنرال اسپک)

| نقش | پورت پیش‌فرض | مسیر / یادداشت |
|-----|----------------|----------------|
| سرویس `idp-spec-runtime-demo` | **3015** | API با پیشوند `http://localhost:3015/api/v1/idp-spec-runtime`؛ سلامت: `GET http://localhost:3015/health` |
| میکروفرانت `mf-idp-spec-runtime-demo` | **5190** (`strictPort`) | `http://localhost:5190/idp-spec-runtime-demo/` — اگر این پورت اشغال باشد، Vite خطا می‌دهد و بالا نمی‌آید (به‌جای پریدن خاموش به پورت دیگر) |
| فرانت پنجره (Shell) | **5173** | لینک «Spec Runtime (دمو)» باید به همان پورت میکروفرانت اشاره کند |

### تنظیم Shell

در `apps/shell/.env` مقدار زیر را با پورت واقعی Vite هماهنگ کنید (پیش‌فرض ریپو **5190**):

```env
VITE_IDP_SPEC_RUNTIME_DEMO_URL=http://localhost:5190/idp-spec-runtime-demo/
```

بعد از تغییر `.env`، سرور dev شل را ری‌استارت کنید.

### پروکسی Vite و Gateway

میکروفرانت در `vite.config.ts` درخواست‌های ` /api/v1/idp-spec-runtime` را به سرویس **3015** پروکسی می‌کند؛ بقیهٔ `/api` به Gateway **4000** می‌رود. برای جزئیات سشن و Gateway به [architecture/frontend-session-and-gateway-batch.md](architecture/frontend-session-and-gateway-batch.md) مراجعه کنید.

### قانون دسترسی API در Gateway (دیتابیس SSO)

درخواست‌های ` /api/v1/idp-spec-runtime` که از **Gateway** عبور کنند (مثلاً وقتی کلاینت مستقیماً به `localhost:4000` بزند)، باید در جدول **`api_access_rules`** (دیتابیس **SSO**) قانون داشته باشند؛ در غیر این صورت پاسخ **403** است.

اسکریپت نمونه (idempotent):

- [`databases/sso-seed-api-access-rules-idp-spec-runtime.sql`](../databases/sso-seed-api-access-rules-idp-spec-runtime.sql)

اجرای نمونه (اتصال را با محیط خودتان عوض کنید):

```bash
psql "postgresql://USER:PASS@localhost:5432/sso" -f databases/sso-seed-api-access-rules-idp-spec-runtime.sql
```

سایر بخش‌ها (مثل workflow، exam-centers) نیز اسکریپت‌های مشابه زیر `databases/` دارند؛ الگوی کلی در [plan-workflow-exam-centers-auth.md](plan-workflow-exam-centers-auth.md) آمده است.

### تنظیم سرویس بک‌اند (اختیاری ولی رایج)

فایل محلی **`services/idp/05-spec-runtime-demo/.env`** را از [`.env.example`](../services/idp/05-spec-runtime-demo/.env.example) بسازید و حداقل **`SPECS_ROOT`** را به یک یا چند پوشهٔ موجود در ریپو (مثلاً `specs/medu-apps`) اشاره دهید. اتصال به PostgreSQL/CouchDB برای mirror و LLM در همان فایل و مستندات سرویس توضیح داده می‌شود؛ **لیست workspace** در API از روی `SPECS_ROOT` روی دیسک است، نه از یک جدول جداگانه.

### ستاد پیش‌ثبت‌نام (`/student-pre-registration/workflows/hq-reset`)

ریست نمونه‌های فلو از سرویس پیش‌ثبت‌نام به **internal-flow** در flow-runtime می‌زند. هر دو سرویس باید همان **`FLOW_RUNTIME_INTERNAL_SECRET`** را داشته باشند:

- [`services/general/03-2-flow-runtime/.env.example`](../services/general/03-2-flow-runtime/.env.example)
- [`services/assessment/02-student-pre-registration/.env.example`](../services/assessment/02-student-pre-registration/.env.example)

پس از کپی به `.env`، هر دو را ری‌استارت کنید.

## ارجاع سریع

- ماتریس پورت‌ها و نام سرویس‌ها: [architecture/services-and-frontends.md](architecture/services-and-frontends.md)
- Gateway: [architecture/api-gateway.md](architecture/api-gateway.md)
