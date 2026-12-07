# DESIGN_SYSTEM — سامانه مدیریت دانش (KMS)

| فیلد | مقدار |
|---|---|
| محصول | `kms` (`05-mf-kms` / `05-kms`) |
| وضعیت | **قفل‌شده — تأیید نهایی HITL Phase-0 (`approved`)** |
| منابع الگو | `packages/shared-ui` · `apps/shell` · `03-mf-internship` · `04-mf-lims` (فقط تراکم و badge) · استاندارد WCAG 2.1 AA |
| ممنوع | تم اختصاصی LIMS teal/gold به‌عنوان palette پایه · فونت‌های غیرفارسی به‌عنوان فونت اصلی · کارت تزئینی در hero · **Dialog برای بدنه داوری (Dialog تأیید مخرب مجاز)** · اتکای صرف به `color` خام MUI برای وضعیت‌ها |

> **HITL OVERRIDE (2026-12-02) — Cobalt / Alabaster redesign wave**  
> کاربر صریحاً قفل Phase-0 IS cyan (`#0284c7`) را برای موج redesign با اسکیل `senior-ui-ux-redesign` + mockupهای پیوست باز کرد.  
> **Primary محصول در `05-mf-kms`:** Cobalt `#2563EB` (hover `#1D4ED8`, soft `#EFF6FF`).  
> **Canvas:** Alabaster `#F8FAFC` + سطح سفید `#FFFFFF` + hairline `#E2E8F0` + `--shadow-card`.  
> **متن:** Deep Slate `#0F172A` / `#475569`.  
> **ممنوع در این موج:** حاشیهٔ رنگی `4px` روی کارت/KPI؛ نوار ضخیم سایدبار؛ واژگان فنی UI (`F02`/`REP-01`/`system_admin`/`mock`).  
> پیاده‌سازی: `src/theme/kmsColors.ts` + `KmsThemeBridge` (بدون تغییر Red Zone / shared-ui package).

---

## ۱. هویت بصری و توکن‌ها

### ۱.۱ اصل برند
KMS روی **تم سازمانی IS** می‌نشیند (هم‌تراز Shell / shared-ui / کارورزی). هویت: آرام، نهادی، کاملاً RTL.  
**استثنأ HITL بالا:** برای MF مدیریت دانش در موج فعلی، برند visual به **Cobalt / Alabaster** سوئیچ شده است؛ الگوهای تعامل (کارتابل، نقش‌محوری) حفظ می‌شوند.

### ۱.۲ پالت رنگ و قوانین کنتراست (Light — قفل + override HITL)
منبع حقیقت MF: `frontends/assessment/05-mf-kms/src/theme/kmsColors.ts` (+ bridge روی shared-ui).  
مقادیر تاریخی IS cyan در جدول زیر فقط برای مرجع قفل Phase-0 نگه داشته شده‌اند؛ **runtime فعلی = ستون Override**.

| توکن CSS | Phase-0 IS | Override HITL (فعال) | کاربرد |
|---|---|---|---|
| `--brand-primary` / `--color-primary` | `#0284c7` | `#2563EB` | دکمه اصلی، تب فعال، pill ناوبری |
| `--brand-hover` / `--color-primary-dark` | `#0369a1` | `#1D4ED8` | hover |
| `--brand-soft` | — | `#EFF6FF` | پس‌زمینهٔ فعال/آیکون دایره‌ای |
| `--bg-canvas` / `--color-bg` | `#f8fafc` | `#F8FAFC` | بوم صفحه |
| `--bg-surface` / `--color-surface` | `#ffffff` | `#FFFFFF` | Paper / AppBar / Drawer |
| `--text-primary` | `rgba(0,0,0,0.87)` | `#0F172A` | متن اصلی |
| `--text-secondary` | `rgba(0,0,0,0.6)` | `#475569` | متن ثانویه |
| `--border-hairline` | `rgba(0,0,0,0.08)` | `#E2E8F0` | divider / outlined |
| `--shadow-card` | — | `0 1px 3px rgba(15,23,42,0.04), 0 6px 16px rgba(15,23,42,0.03)` | ارتفاع کارت |
| `--color-success` | `#16a34a` | soft pill `#F0FDF4` / `#15803D` | انتشار |
| `--color-warning` | `#d97706` | soft pill `#FFFBEB` / `#B45309` | هشدار |
| `--color-error` | `#dc2626` | soft pill `#FEE2E2` / `#991B1B` | رد |
| `--color-info` | `#0369a1` | soft pill `#EFF6FF` / `#1D4ED8` | در جریان |

* **Dark Mode:** تبعیت محض از `getTheme('dark')` در `shared-ui`. استفاده از رنگ‌های hard-coded یک‌بارمصرف در صفحات ممنوع است.
* **ورود Medu (`MeduPortalLoginLanding`):** رنگ `#2f6df6` منحصراً برای CTA صفحه ورود؛ بلافاصله پس از ورود، تم به primary IS سوئیچ می‌شود.

### ۱.۳ رنگ‌بندی و تمایز بصری ۱۷ وضعیت دانش (`statusMeta.ts`)
* **قانون پیاده‌سازی Chip (قفل):** استایل رنگ (Soft-Fill `bgcolor` و `color` متن) باید **فقط از طریق `sx` و نقشه مرکزی `statusMeta.ts`** اعمال شود تا با پالت پیش‌فرض MUI تداخل نکند؛ استفاده از prop `color` معنایی MUI در صورت استفاده، صرفاً اختیاری/فرعی است و نباید استایل `sx` را بازنویسی کند.
* **تمایز غیررنگی:** استفاده از **نشانگر پیشوند (Dot یا Icon)** برای تمایز وضعیت‌های هم‌خانواده بدون وابستگی صرف به رنگ الزامی است:

| وضعیت | برچسب فارسی UI | گروه معنایی | استایل `sx` در Chip (`bg` / `text` / `border یا نشانگر`) |
|---|---|---|---|
| `DRAFT` | پیش‌نویس | نویسنده | `#f1f5f9` / `#475569` (نقطه توخالی) |
| `PENDING_BRANCH` | در انتظار شاخه | صف F02 | `#e8eef8` / `#1e4b8a` |
| `UNDER_REVIEW` | در داوری | صف F03 | `#e0f2fe` / `#0369a1` |
| `RE_REVIEW` | داوری مجدد | صف F03 (اصلاح‌شده) | `#e0f2fe` / `#0369a1` + **حاشیه خط‌چین یا آیکون چرخش** |
| `REVIEWING` | بازبینی انقضا | صف F07 | `#e0f2fe` / `#0369a1` + **آیکون ساعت** |
| `RETURNED` | بازگردانده‌شده | اصلاح نویسنده | `#fff4e0` / `#8a5a12` |
| `PENDING_MERGE` | در انتظار ادغام | پیشنهاد ادغام | `#fef3c7` / `#92400e` |
| `MERGED` | ادغام‌شده | پایانی | `#eef2f6` / `#334155` |
| `PUBLISHED` | منتشرشده | فعال عمومی | `#dcfce7` / `#166534` |
| `EXPIRING` | رو به انقضا | هشدار چرخه عمر | `#ffedd5` / `#c2410c` |
| `ARCHIVED` | آرشیو | پایانی | `#eeeae6` / `#5c534c` |
| `REJECTED` | رد نهایی | پایانی | `#fee2e2` / `#991b1b` |
| `BLOCKED` | مسدود | گزارش محتوا | `#fee2e2` / `#991b1b` + آیکون قفل/ممنوع |
| `RETURN_DEADLINE_EXPIRED` | مهلت اصلاح گذشته | پایانی سیستم | `#fee2e2` / `#7f1d1d` |
| `AUTO_REJECTED` | رد خودکار | پایانی سیستم | `#fecaca` / `#991b1b` |
| `AUTO_BLOCKED_REPORTS` | مسدود خودکار گزارش‌ها | سیستم | `#fecaca` / `#7f1d1d` |
| `COMMERCIAL_PENDING` | انتظار تجاری | Feature Flag | `#f3e8ff` / `#6b21a8` (فقط با فلگ فعال؛ در ممیزی اگر فلگ خاموش است `skip` شود) |

### ۱.۴ تایپوگرافی و تراز RTL
| سطح | اندازه | وزن | کاربرد و قواعد فنی |
|---|---|---|---|
| فونت | **Vazirmatn** (ترجیح fallback: `Tahoma`؛ همگام‌سازی stack با `shared-ui` به‌صورت جداگانه / Yellow اختیاری) | — | کل رابط کاربری |
| `h4` | `2rem` (32px) | 700 | فقط صفحات خطای تمام‌صفحه (403/404) |
| `h5` | `1.5rem` (24px) | 700 | عنوان اصلی صفحه / عدد کارت KPI |
| `h6` | `1.25rem` (20px) | 600 | عنوان بخش، AppBar، عنوان Drawer/Dialog |
| `body1` | `1rem` (16px) | 400 | متن مطالعه دانش، فرم‌ها و توضیحات |
| `body2` | `0.875rem` (14px) | 400 | ردیف جدول، کارت پرونده، متن ثانویه |
| `caption` | `0.75rem` (12px) | 400 | برچسب فیلد، timestamp، تگ SLA |

* **قواعد قطعی تایپوگرافی RTL:**
  1. اعمال `font-feature-settings: "tnum"` (اعداد هم‌عرض) روی تمام جداول، کدهای پیگیری، تاریخ‌های جلالی و کارت‌های KPI.
  2. شکستن متن‌های طولانی بدون فاصله (مثل لینک‌ها یا شناسه‌ها): `overflow-wrap: break-word`؛ در ردیف‌های کارتابل عنوان حداکثر `2 lines` (`line-clamp-2`) با `Tooltip` کامل.
  3. دکمه‌ها: `textTransform: none` و `fontWeight: 600`.
  4. ارقام نمایشی فارسی (`۰–۹`)، شناسه‌های فنی و UUID انگلیسی (`LTR`).
  5. **قانون واحد اعداد KPI/Stat (قفل — B-32):** مقدار عددی کارت‌های KPI/Stat (کارت‌های داشبورد و گزارش) همیشه **ارقام لاتین + `fontVariantNumeric: "tabular-nums"` (`tnum`)** رندر شود — هم‌راستا با جداول گزارش و بند ۱ بالا. تبدیل به ارقام فارسی (`faDigits`) روی Stat/Tile ممنوع است؛ ارقام فارسی فقط برای **متن بدنه** (جملات، برچسب‌های توضیحی) که قبلاً فارسی بوده‌اند کاربرد دارند.

### ۱.۵ فاصله‌گذاری، شعاع و عمق (Elevation)
* **مقیاس Spacing:** پایه `4px` (`4 / 8 / 12 / 16 / 24 / 32 / 48`).
* **Padding:** صفحه دسکتاپ `p: 3` (24px)، موبایل `p: 2` (16px)؛ فاصله بین فیلدهای فرم `16px`؛ فاصله بین بخش‌های منطقی فرم `24px`.
* **Border Radius:** `Paper / Dialog / Drawer` معادل `8px`؛ `Button / TextField / Alert` معادل `6px`؛ کارت‌های کارتابل `12px` (`borderRadius: 1.5`) با `variant="outlined"`.
* **Elevation:** حداکثر `elevation: 1` برای AppBar و `boxShadow: 2` هنگام hover کارت‌های قابل کلیک. سایه‌های سنگین یا تزئینی ممنوع.

---

## ۲. ساختار پوسته، ناوبری و واکنش‌گرایی

### ۲.۱ پوسته محصول (AppShell / AppLayout)
* **جهت:** `dir="rtl"` در ریشه سند و `direction: 'rtl'` در تم MUI.
* **سایدبار راست:** ثابت در `md+` به عرض قفل‌شده **260px** (`anchor="right"`).
* **AppBar:** چسبیده در بالا (`sticky`)، ارتفاع `64px`، `bgcolor: background.paper`، `border-bottom: 1px solid divider`.
  * **راست (شروع منطقی):** عنوان «سامانه مدیریت دانش (KMS)» (`h6`) + دکمه باز/بسته کردن منو در موبایل.
  * **چپ (پایان منطقی):** `UserMenu` (نمایش نام، نقش فعال، سوییچ نقش و خروج) — اجباری.
* **محدوده محتوا (Container Max-Width):**
  * کارتابل‌های عملیاتی و فرم‌های ثبت/داوری: `maxWidth: 1040px`.
  * داشبورد KPI و جداول گزارش‌ها (`REP-01..09`): `maxWidth: 1400px`.

### ۲.۲ ناوبری نقش‌محور و کنترل دسترسی
* نمایش آیتم منو صرفاً با `hasSectionKeyAccess(section_key)`.
* کنترل دکمه‌ها و اقدامات حساس با `componentAccess={{ routePath, componentName }}` از `iamPageComponents.ts`.
* **اصل Hide-over-Disable:** اقداماتی که نقش فعلی مجوز آن‌ها را ندارد **مخفی (Hide)** می‌شوند؛ از نمایش دکمه‌های غیرفعال (Disabled Bait) خودداری شود (مگر زمانی که دکمه به دلیل نقص اعتبارسنجی فرم یا پیش‌نیاز داده موقتاً غیرفعال است که در این صورت باید `Tooltip` علت را توضیح دهد).

### ۲.۳ Breadcrumb و واکنش‌گرایی
* **Breadcrumb:** در تمام صفحات داخلی به جز داشبورد `/` نمایش داده شود (مثال: `خانه / کارتابل داوری / پرونده KMS-1405-0412`).
* **جداول در صفحات کوچک و گزارش‌های عریض:** استفاده از `Sticky Header` + ثابت‌کردن ستون اول (عنوان/کد پرونده) در سمت راست هنگام اسکرول افقی.

---

## ۳. الگوهای تعامل و کامپوننت‌های استاندارد

### ۳.۱ کتابخانه کامپوننت‌ها (`packages/shared-ui`)
استفاده اجباری از کامپوننت‌های `shared-ui` (`AuthGuard`, `UserMenu`, `RequireComponentAccess`, `DynamicFormRenderer`, `SpecPresentationView`, `Button`, `Alert`, `Dialog`, `Skeleton`, `Chip`, `Table/DataGrid`). ایجاد Wrapper موازی برای دکمه یا بج در `05-mf-kms` ممنوع است.

### ۳.۲ استاندارد نمایش SLA و مهلت زمانی
هر پرونده دارای مهلت در کارتابل و صفحه جزئیات باید یک نشانگر یکپارچه SLA داشته باشد:
* **در مهلت (> ۴۸ ساعت مانده):** متن `caption` با رنگ `--color-muted` + آیکون ساعت.
* **نزدیک به انقضا (≤ ۴۸ ساعت مانده):** نشانگر کهربایی (`#fff4e0` / `#8a5a12`) با متن دقیق (مثلاً: «۱۸ ساعت مانده»).
* **منقضی / نقض مهلت:** نشانگر قرمز (`#fee2e2` / `#991b1b`) با متن «مهلت گذشته».

### ۳.۳ کارتابل و الگوهای تصمیم‌گیری (F02, F03, F07)
* **ساختار کارتابل:**
  1. هدر صفحه: عنوان (`h5`) + توضیح یک‌خطی هدف کارتابل.
  2. نوار فیلتر: تب‌های وضعیت کلیدی + جست‌وجوی عنوان/کد + بازه تاریخ (با دکمه «پاک‌کردن فیلترها»).
  3. کارت‌های پرونده: نمایش کد رهگیری (`tnum`)، عنوان دانش، دسته‌بندی/شاخه، `StatusBadge`، تگ `SLA`، و دکمه اقدام اصلی.
* **الگوی داوری و اقدام (F03 / F02 / F07):**
  * **الگوی ظرف بررسی (Container Rule):** استفاده از `Dialog` برای بدنه داوری متنی ممنوع است. از **Drawer راست** (یا صفحه جزئیات کامل) استفاده شود تا داور هم‌زمان به متن دانش دسترسی داشته باشد.
  * **قانون واکنش‌گرایی Drawer (قفل):**
    * در `lg+` (دسکتاپ استاندارد با سایدبار `260px`): عرض Drawer بین `560px` تا `680px`.
    * در `md` (لپ‌تاپ باریک که سایدبار `260px` باز است): حداکثر عرض `min(560px, calc(100vw - 280px))` یا نمایش به‌صورت صفحه جزئیات.
    * در `< md` (تبلت و موبایل): **تمام‌عرض (`100vw`)** یا ناوبری به صفحه جزئیات تمام‌صفحه.
  * **مقایسه نسخه‌ها (Diff View):** در وضعیت‌های `RE_REVIEW` و `PENDING_MERGE`، نمایش تفاوت نسخه قبلی و جدید (یا دو دانش کاندید ادغام) به‌صورت کنار هم یا هایلایت تغییرات الزامی است.
  * **رعایت حریم خصوصی داوری:** در F03 هویت نویسنده در UI مخفی است؛ نام فیلدهای فرم نباید هیچ نشانی از ثبت‌کننده داشته باشد.
  * **سلسله‌مراتب دکمه‌های تصمیم (قانون فیتس):**
    * راست: اقدام مثبت (`تأیید / انتشار` — `Button variant="primary"`).
    * وسط: اقدام اصلاحی (`بازگردانی جهت اصلاح` — `Button variant="secondary"`).
    * چپ با فاصله حداقل `24px`: اقدام مخرب (`رد نهایی / مسدودسازی` — `Button variant="danger"` همراه با **`Dialog` تأیید مخرب** و انتخاب علت اجباری).

### ۳.۴ فرم‌های چندمرحله‌ای (F01)
* **مرحله ۱ (اطلاعات هویتی HRM):** نمایش به صورت باکس خلاصه فقط‌خواندنی (`Read-only Summary Card`) با آیکون قفل برای جلوگیری از شلوغی فرم.
* **مرحله ۲ (محتوا و پیوست):** تفکیک شفاف دو دکمه: `ذخیره پیش‌نویس (SAVE_DRAFT)` (ثانویه) و `ارسال نهایی (SUBMIT)` (اصلی) + نمایش وضعیت ذخیره‌سازی در بالای فرم.

### ۳.۵ مدیریت حالت‌های داده (`StateViews` یکپارچه)
همه صفحات داده باید از کامپوننت مشترک `StateViews` تبعیت کنند:
* **Loading اولیه:** `CircularProgress` مرکز با `py: 6`.
* **Loading بروزرسانی/فیلتر:** `Skeleton` هم‌اندازه با کارت‌ها یا ردیف‌های جدول (جلوگیری از پرش صفحه / Layout Shift).
* **Empty State:** آیکون خطی ساده + متن راهنما (`--color-muted`) + حداکثر یک دکمه CTA مرتبط (یا دکمه «بازنشانی فیلترها» اگر خالی بودن به دلیل فیلتر است).
* **Error Handling:**
  * `403`: «شما با نقش فعلی به این بخش دسترسی ندارید.» (بدون نمایش جزئیات فنی یا Stack Trace).
  * `502 / 503`: «سرویس مدیریت دانش موقتاً در دسترس نیست.» + دکمه `تلاش مجدد`.
  * `Network Error`: «ارتباط با شبکه برقرار نشد. اتصال اینترنت خود را بررسی کنید.» + دکمه `تلاش مجدد`.

---

## ۴. نقشه ممیزی صفحات × نقش‌ها (Phase-1 Execution Plan)

ممیزی صفحه‌به‌صفحه پس از قفل شدن این سند به ترتیب زیر انجام می‌شود (شرط عبور از هر صفحه: `0 Critical / 0 Major`):

| اولویت | مسیر | صفحه | section_key | نقش‌های ممیزی | حالت‌های اجباری تست UI |
|---|---|---|---|---|---|
| ۱ | `/` | داشبورد KPI | `kms.reports` | knowledge_manager, system_admin, kms_team_manager | default, loading, empty, error |
| ۲ | `/author` | کارتابل / ثبت دانش (F01) | `kms.author.kartabl` | author (+ reader مشاهده) | default, loading, empty, draft, validation-error |
| ۳ | `/expert` | کارتابل خبره (F03) | `kms.expert.inbox` | expert | default, loading, empty, review-drawer, re-review-diff |
| ۴ | `/branches` | درخت / صف شاخه (F02) | `kms.branch.inbox` | kms_team_member, kms_team_manager | default, loading, empty, approve/reject-dialog |
| ۵ | `/search` | دانش‌ها / جستجو (F04) | `kms.public.search` | همه نقش‌ها | default, loading, empty, detail-view |
| ۶ | `/lifecycle` | چرخه عمر / آرشیو (F07) | `kms.manager.lifecycle` | knowledge_manager | default, loading, empty, extend/archive-drawer |
| ۷ | `/training` | اسناد آموزشی (F06) | `kms.training` | kms_team_manager | default, loading, empty, activate/archive |
| ۸ | `/settings` | تنظیمات L1–L4 (F05) | `kms.settings` | system_admin | default, loading, locked, 403-other-roles |
| ۹ | `/users` | کاربران و دسترسی‌ها | `kms.users` | system_admin, kms_team_manager | default, loading, empty, 403-other-roles |
| ۱۰ | `/reports` | گزارش‌ها REP-01..09 | `kms.reports` | knowledge_manager, system_admin, kms_team_manager | default, loading, empty, error, sticky-table |
| ۱۱ | `/profile` | پروفایل / تنظیمات شخصی | `kms.author.kartabl` | همه نقش‌های واردشده | default, loading |

---

## ۵. چک‌لیست تصمیم‌های قفل‌شده (Phase-0 Sign-off)
1. **پالت:** `shared-ui` sky (`#0284c7` / `#0369a1` برای لینک و متن) — بدون رنگ‌بندی اختصاصی LIMS.
2. **تایپوگرافی:** `Vazirmatn` (ترجیح fallback: `Tahoma`) + مقیاس `h4–caption` + `tnum` برای جداول و کدها.
3. **هندسه:** Spacing پایه `4px`؛ Radius کانتینر `8px` / کنترل `6px` / کارت کارتابل `12px`.
4. **چیدمان:** سایدبار راست `260px`؛ کارتابل و فرم‌ها `maxWidth: 1040px`؛ داشبورد/گزارش `maxWidth: 1400px`.
5. **وضعیت‌ها:** ۱۷ وضعیت در `statusMeta.ts` فقط با `sx` (بدون تکیه بر `color` خام MUI) + تمایز آیکون/حاشیه برای هم‌خانواده‌ها (`COMMERCIAL_PENDING` در صورت خاموش بودن فلگ در ممیزی `skip` می‌شود).
6. **تعامل داوری:** `Drawer` واکنش‌گرا (`< md` تمام‌عرض یا صفحه جزئیات) برای بدنه داوری F03/F07 + `Diff View` برای اصلاحات/ادغام + `Dialog` مجاز برای تأیید اقدامات مخرب.
7. **فرم‌ها و وضعیت داده:** `DynamicFormRenderer` برای F01–F07 و کامپوننت یکپارچه `StateViews`.
8. **امنیت و ورود:** الگوی Hide برای اقدامات غیرمجاز + `UserMenu` برای سوییچ نقش + ورود از مسیر `my.medu.ir`.

---

## ۶. ساختار استخراج به اسکیل `gss-visual-identity` (پس از قفل)
پس از ثبت `approved` در `state.json`، بلوک‌های زیر بدون وابستگی به منطق KMS به اسکیل مشترک سازمانی منتقل می‌شوند:
* `tokens-is-palette.md` (جدول توکن‌های رنگ + قوانین کنتراست WCAG AA)
* `tokens-type-space.md` (مقیاس Vazirmatn + `tnum` + شبکه 4px و Radius)
* `pattern-shell-rtl.md` (سایدبار 260px راست + AppBar + UserMenu + Sticky Tables)
* `pattern-kartabl.md` (ساختار کارتابل، تگ SLA، Drawer واکنش‌گرا و سلسله‌مراتب دکمه‌های تصمیم)
* `pattern-states.md` (کامپوننت `StateViews` و متن‌های استاندارد فارسی خطاهای HTTP)
* `pattern-status-chip.md` (قرارداد `sx` Soft-Fill و نشانگرهای غیررنگی برای Enumهای چندوضعیتی)
* `checklist-phase0.md` (چک‌لیست ممیزی پیش از شروع کدنویسی)
