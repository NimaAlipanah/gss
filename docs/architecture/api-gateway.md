# API Gateway با Express

## هدف

- نقطه ورود واحد برای تمام درخواست‌های API از فرانت‌ها.
- روتینگ به سرویس مناسب، احراز هویت، نسخه‌گذاری و در صورت نیاز محدودیت نرخ و لاگ.

## فناوری

- **چارچوب:** Express.js (Node.js).
- **پروکسی به سرویس‌ها:** با استفاده از `http-proxy-middleware` یا درخواست HTTP به پورت/هاست هر سرویس (بر اساس طراحی نهایی استقرار).

## ساختار روت‌های پیشنهادی

```
/api/v1/
├── sso/             → سرویس SSO (احراز هویت، لاگین، رفرش، خروج، me)
├── entity-core/     → سرویس Entity Core (EAV)
├── base-entity/     → سرویس Base Entity
├── workflow/        → سرویس Workflow Engine
├── matrix/          → سرویس Matrix Calculator
├── education/       → سرویس Education System
├── registration/    → سرویس Registration
├── classes/        → سرویس Class Management
├── in-class/        → سرویس In-Class
├── exams/           → سرویس Exams & Grades
├── beyond-curriculum/ → سرویس Beyond Curriculum
├── health/          → سرویس Health
├── sports/          → سرویس Sports
├── safety/          → سرویس Safety
├── maintenance/     → سرویس Maintenance
├── accounting/       → سرویس Accounting
├── reporting/       → سرویس Reporting & EMIS Export
├── equity/            → سرویس Equity & Disaggregation
├── school-hr/         → سرویس School HR
├── teacher-development/   → سرویس Teacher Development
├── early-childhood/        → سرویس Early Childhood (ECE)
├── school-governance/        → سرویس School Governance & Community
└── namad/                    → سرویس Student Care (Namad)
```

## وظایف Gateway

| وظیفه | توضیح |
|-------|--------|
| **روتینگ** | مسیر بر اساس prefix به سرویس مربوطه هدایت شود. |
| **احراز هویت** | بررسی توکن (JWT یا session)؛ در صورت نیاز استخراج کاربر/نقش و ارسال به سرویس (header یا context). |
| **مجوز (اختیاری)** | بررسی نقش برای مسیرهای حساس (مثلاً فقط مدیر یا معلم). |
| **نسخه‌گذاری** | استفاده از prefix مثل `/api/v1/` برای سازگاری با نسخه‌های بعدی. |
| **Rate limiting** | محدودیت درخواست بر اساس IP یا کاربر برای جلوگیری از سوءاستفاده. |
| **لاگ و متریک** | لاگ درخواست/پاسخ، زمان پاسخ، کد وضعیت؛ آماده برای ارسال به سیستم مانیتورینگ. |
| **CORS** | تنظیم CORS برای دامنه(های) فرانت پنجره و میکروفرانت‌ها. |

## ارتباط سرویس به سرویس

- **رویکرد A:** فرانت فقط با Gateway صحبت می‌کند؛ سرویس‌ها با هم مستقیم (داخلی) صحبت می‌کنند و Gateway فقط ترافیک کلاینت را هدایت می‌کند.
- **رویکرد B:** درخواست‌های سرویس-به-سرویس هم از طریق Gateway عبور کنند (یک نقطه ورود؛ ساده‌تر برای لاگ/امنیت، با هزینه یک hop اضافه).

در مستندات فعلی **رویکرد A** به‌عنوان پیش‌فرض در نظر گرفته شده است؛ در فاز پیاده‌سازی با توجه به استقرار (کامنت، کوبرنتیز، …) قابل تغییر است.

## امنیت و احراز هویت (پیاده‌سازی شده)

- **میدلور احراز هویت:** توکن از cookie (`accessToken`) یا header `Authorization: Bearer <token>` خوانده می‌شود؛ اعتبارسنجی JWT با `JWT_SECRET`؛ در صورت معتبر بودن، `req.user = { userId, roles }` تنظیم می‌شود.
- **Whitelist مسیرهای عمومی:** مسیرهای `/api/v1/sso/login` و `/api/v1/sso/refresh` بدون توکن قابل دسترسی‌اند؛ درخواست مستقیم به سرویس SSO پروکسی می‌شود.
- **مدل role–API (کنترل دسترسی):** قوانین دسترسی از جدول `api_access_rules` در دیتابیس خوانده می‌شوند؛ برای هر مسیر و متد، نقش‌های مجاز با نقش‌های کاربر مقایسه می‌شوند؛ در صورت عدم تطابق پاسخ `403 Forbidden`؛ در صورت مجاز، هدرهای `X-User-Id` و `X-User-Roles` به درخواست پروکسی‌شده به سرویس پشت‌سر اضافه می‌شوند.
- سایر مسیرهای `/api/*` به توکن معتبر و نقش مجاز نیاز دارند.

## سلامت سرویس‌ها (Health Check)

- مسیر جدا برای سلامت خود Gateway: مثلاً `GET /health`.
- Gateway می‌تواند به سلامت سرویس‌های پشت‌سر (برای load balancer یا ارکستراسیون) پاسخ دهد یا فقط وضعیت خود را گزارش کند؛ در فاز پیاده‌سازی مشخص می‌شود.

## فایل‌های پیشنهادی (در فاز پیاده‌سازی)

- `src/routes/` — تعریف روت‌ها و پروکسی به هر سرویس.
- `src/middleware/auth.js` — میدلور احراز هویت.
- `src/middleware/rateLimit.js` — محدودیت نرخ.
- `src/config/services.js` — آدرس/پورت سرویس‌ها برای پروکسی.
- `src/app.js` — اتصال میدلورها و روت‌ها.

این سند مبنای طراحی API Gateway است؛ جزئیات کد و پورت‌ها در مرحله پیاده‌سازی تکمیل می‌شوند.
