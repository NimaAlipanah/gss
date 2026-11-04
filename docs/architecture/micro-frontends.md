# میکروفرانت‌ها و فرانت پنجره (Shell)

## مفهوم

- **فرانت پنجره (Shell / Host):** اپلیکیشن واحد که کاربر با آن کار می‌کند؛ منو، ناوبری، احراز هویت و قالب مشترک را فراهم می‌کند و بر اساس مسیر (route) یا نقش کاربر، یکی از میکروفرانت‌ها را لود و نمایش می‌دهد.
- **میکروفرانت:** اپلیکیشن فرانت‌اند مستقل مربوط به یک سرویس؛ خودش با API همان سرویس (از طریق Gateway) ارتباط دارد و در داخل Shell به‌صورت یک ماژول/صفحه اجرا می‌شود.

## اصول

1. **یک فرانت به ازای هر سرویس:** هر سرویس کسب‌وکاری یا عمومی که UI دارد، یک میکروفرانت اختصاصی دارد (مثلاً MF-Registration برای سرویس Registration).
2. **اتصال از طریق فرانت پنجره:** کاربر فقط با Shell کار می‌کند؛ Shell تصمیم می‌گیرد کدام میکروفرانت را در کدام مسیر نشان دهد.
3. **عدم وابستگی مستقیم بین میکروفرانت‌ها:** میکروفرانت‌ها ترجیحاً مستقل باشند؛ در صورت نیاز به داده مشترک از Shell یا یک لایه مشترک (مثلاً event bus سبک یا shared state محدود) استفاده شود تا وابستگی سخت بین باندل‌ها ایجاد نشود.

## نقشه مسیر پیشنهادی (در Shell)

| مسیر (نمونه) | میکروفرانت | سرویس |
|---------------|-------------|--------|
| `/entity-core` | MF-EntityCore | Entity Core (EAV) |
| `/base-entity` | MF-BaseEntity | Base Entity |
| `/workflow` | MF-Workflow | Workflow Engine |
| `/matrix` | MF-Matrix | Matrix Calculator |
| `/education` | MF-Education | Education System |
| `/registration` | MF-Registration | Registration |
| `/classes` | MF-ClassManagement | Class Management |
| `/in-class` | MF-InClass | In-Class |
| `/exams` | MF-Exams | Exams & Grades |
| `/beyond-curriculum` | MF-BeyondCurriculum | Beyond Curriculum |
| `/health` | MF-Health | Health |
| `/sports` | MF-Sports | Sports |
| `/safety` | MF-Safety | Safety |
| `/maintenance` | MF-Maintenance | Maintenance |
| `/accounting` | MF-Accounting | Accounting |
| `/reporting` | MF-Reporting | Reporting & EMIS Export |
| `/equity` | MF-Equity | Equity & Disaggregation |
| `/hr` | MF-SchoolHR | School HR |
| `/teacher-development` | MF-TeacherDevelopment | Teacher Development |
| `/early-childhood` | MF-EarlyChildhood | Early Childhood (ECE) |
| `/governance` | MF-SchoolGovernance | School Governance & Community |
| `/namad` | MF-Namad | Student Care (Namad) |

مسیرها و نام میکروفرانت‌ها در فاز طراحی نهایی قابل تنظیم هستند (مثلاً چند سطح برای زیرمنوها).

## تکنیک‌های لود میکروفرانت (برای فاز پیاده‌سازی)

- **Single-SPA:** Shell به‌صورت روتِر عمل می‌کند و هر میکروفرانت به‌صورت اپلیکیشن ثبت شده در مسیر مشخص لود می‌شود (اگر با SPAها سازگار باشد).
- **Module Federation (Webpack):** هر میکروفرانت یک remote است و Shell در runtime ماژول را از سرور همان فرانت می‌گیرد.
- **iframe:** هر میکروفرانت در iframe لود شود (ساده ولی محدودیت در UX و اشتراک state).
- **ساختار ساده با مسیر و باندل جدا:** Shell بر اساس مسیر یک اسکریپت/صفحه جدا لود کند و در یک container رندر کند.

انتخاب نهایی با توجه به چارچوب فرانت (React، Vue، Angular و غیره) و نیاز به اشتراک state/تم در فاز پیاده‌سازی انجام می‌شود.

## ارتباط Shell با Gateway

- Shell فقط با یک base URL صحبت می‌کند (مثلاً `https://api.example.com` یا نسبی `/api`).
- تمام درخواست‌های API از طرف میکروفرانت‌ها با همان base URL و مسیرهای `/api/v1/<service>/...` انجام می‌شود؛ بنابراین از دید شبکه، تنها کلاینتِ Gateway همان Shell/مرورگر است و میکروفرانت‌ها از طریق همین پایه با سرویس‌ها ارتباط دارند.

## خلاصه

- **Shell:** میزبان، منو، احراز هویت، روتینگ به میکروفرانت‌ها.
- **میکروفرانت:** یک فرانت مستقل به ازای هر سرویس، اتصال از طریق Shell و API از طریق Gateway.
- جزئیات هر میکروفرانت در پوشه مربوط به همان سرویس در `docs/services/` (بخش frontend) و در `docs/frontends/` در صورت نیاز به سند مشترک توضیح داده شده است.
