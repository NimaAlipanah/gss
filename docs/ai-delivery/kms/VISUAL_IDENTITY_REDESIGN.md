# هویت بصری و پلی‌بوک بازطراحی — سامانه مدیریت دانش (KMS)

| فیلد | مقدار |
|---|---|
| محصول | `kms` (`05-mf-kms`) |
| وضعیت | **HITL: بازطراحی صفحه‌به‌صفحه in_progress** (نه فقط chrome) · فاز A shipped · فاز B برای FE با قرارداد داده unblock |
| مبنا | `DESIGN_SYSTEM.md` قفل‌شده (توکن‌های IS حفظ می‌شود) + الگوی تجربهٔ `03-mf-internship` |
| ممنوع در این دور | اختراع فیلد BE (`review_due_at` و …) · پالت purple/cream/glow · Dialog برای بدنهٔ داوری |
| هدف | UI بی‌رمق → کارتابل غنی با accent **آبی روشن + سرمه‌ای** داخل پالت IS |

---

## ۱. روش کار (analysis → redesign loop)

این حلقه برای محصولات بعدی GSS هم قابل‌استفاده است.

### ۱.۱ تحلیل (قبل از هر خط CSS)

1. **صفحه را همان‌طور که کاربر می‌بیند بخوان** — چگالی، سلسله‌مراتب عنوان، خالی‌بودن الگوها، نبود فیلتر/SLA/نقش.
2. **مرجع کارورزی را نام ببر** — کدام الگوی مشخص (KPI کلیک‌پذیر، کارت کارتابل با شبکهٔ Field، نوار نقش، فیلتر، Drawer تصمیم).
3. **شکاف چهارلنزی را فقط Critical/Major ثبت کن** — UI / UX / System / Graphic؛ nit را برای بعد نگه دار.
4. **بریف بازطراحی بنویس** — بخش‌ها از بالا به پایین، کامپوننت‌ها، empty/error، تفاوت نقش‌ها.

### ۱.۲ قفل هویت (قبل از کد)

5. **توکن‌های سازمانی را حفظ کن** (`#0284c7` و …) ولی **سلسله‌مراتب سطح** را قوی‌تر تعریف کن (surface لایه‌ای، selected سایدبار، KPI، chrome کارتابل).
6. سند `VISUAL_IDENTITY_REDESIGN.md` را برای HITL بفرست؛ تا تأیید کاربر، صفحات را `re-approved` نکن.
7. پس از تأیید: `DESIGN_SYSTEM.md` را با بلوک‌های opinionated این سند همگام کن یا این سند را «منبع اجرا» اعلام کن؛ سپس backlog فازبندی‌شده به `gss-frontend`.

### ۱.۳ اجرا و ممیزی

8. پیاده‌سازی فاز به فاز (Shell → Kartabl shared → صفحات عملیاتی → گزارش/تنظیمات).
9. ممیزی صفحه‌به‌صفحه با evidence واقعی تا `0 critical / 0 major`.
10. حلقه را برای محصول بعدی تکرار کن؛ الگوهای portable را به `gss-visual-identity/references` برگردان.

---

## ۲. اصول بازطراحی نسبت به کارورزی

### ۲.۱ چه چیزی را کپی می‌کنیم (الگوی تجربه)

| الگوی کارورزی | فایل مرجع تقریبی | کاربرد در KMS |
|---|---|---|
| خوش‌آمد نقش‌محور + داشبورد دووجهی | `DashboardPage.tsx` | `/` بر اساس نقش: مدیر KPI کلیک‌پذیر؛ خبره میان‌بر کارتابل؛ نویسنده CTA ثبت |
| کارت KPI درشت (`h4`/`h5` وزن ۸۰۰) + رنگ معنایی + کلیک به صف | `StatCard` | داشبورد و بالای کارتابل‌ها |
| کارت پروندهٔ غنی: عنوان + متادیتا Grid (caption/value) + Chip مرحله + دکمه‌های تصمیم | `KartablPage.tsx` | `/author`, `/expert`, `/branches` pending, `/lifecycle` queue |
| سایدبار راست با آیکون + selected واضح | `AppShell.tsx` | AppShell KMS |
| نوار/سوییچ نقش در chrome | `LegacyRoleBar` / `RoleSwitcher` / `UserMenu` | نقش فعال همیشه قابل‌دیدن؛ UserMenu کافی است ولی AppBar باید نقش را نشان دهد |
| برچسب وضعیت متمرکز | `ITEM_STATE_META` / constants | ادامهٔ `statusMeta.ts` + soft-fill |
| عنوان برند در AppBar کوچک + محصول در محتوا | branding کارورزی | AppBar: نام کوتاه پلتفرم؛ عنوان صفحه در content hero |

### ۲.۲ چه چیزی را کپی نمی‌کنیم

- پالت یا فونت خارج از IS / shared-ui
- `LegacyRoleBar` شناور fixed با استایل Tailwind پروتوتایپ — در KMS فقط الگوی «نقش فعال مرئی» داخل AppBar/`UserMenu`
- دکمه‌های MUI خام `color="success|error"` برای تصمیم؛ در KMS همچنان `Button` shared-ui (`primary` / `secondary` / `danger`)
- منطق دامنهٔ کارورزی (مرحله مجوز، مدرسه، …)
- Dialog برای متن بلند دانش — Drawer می‌ماند
- کارت تزئینی در hero ورود؛ ورود = `MeduPortalLoginLanding` با عنوان KMS

### ۲.۳ اصل کلیدی

**پالت یکسان ≠ UI یکسان.** کارورزی با همان sky `#0284c7` حس «محصول جدی» می‌دهد چون: تراکم اطلاعات، وزن تایپ KPI، selected قوی، شبکهٔ متادیتا، CTA نقش‌محور. KMS فعلی فقط Paper نازک + PageHeader دارد → حس اسکلت.

---

## ۳. هویت بصری جدید (opinionated — داخل توکن‌های IS)

پالت پایه از `DESIGN_SYSTEM.md` / shared-ui حفظ می‌شود؛ **accent سرمه‌ای + آبی روشن** برای زنده کردن chrome بدون ترک هویت سازمانی.

### ۳.۱ سلسله‌مراتب رنگ / سطح (Surface stack) + accent صریح

| لایه / توکن | مقدار | کاربرد |
|---|---|---|
| Canvas | `--color-bg` `#f8fafc` | پس‌زمینهٔ کل MF |
| Soft fill (آبی روشن) | `#e0f2fe` · `#f0f9ff` | strip فیلتر، wash سایدبار/AppBar اختیاری، fill selected نرم |
| Primary (keep) | `#0284c7` | CTA، نوار selected راست ۳px، لینک قوی |
| Navy ink / chrome | `#0c4a6e` | متن selected rail، عنوان chrome سنگین، ink ثانویهٔ برند |
| Navy chrome mid | `#075985` | hover/active آیکون ناو، divider رنگی ملایم، لبهٔ KPI info |
| Chrome | `#ffffff` + `border-bottom divider`؛ **اختیاری:** wash نوار AppBar با `#f0f9ff` | AppBar sticky |
| Rail | پایه `#ffffff` یا wash `#f0f9ff`؛ **selected:** متن `#0c4a6e` وزن ۶۰۰ + fill `#e0f2fe` + نوار راست `3px solid #0284c7` | سایدبار ۲۶۰ |
| Raised card | `#ffffff` · `border: 1px solid rgba(0,0,0,0.08)` · `borderRadius: 12` · hover: `boxShadow: 2` | کارت کارتابل / نتیجه جستجو |
| KPI tile | surface + **لبهٔ بالای رنگی ۴px** (info از navy/primary؛ success/warning/error semantic) | داشبورد |
| Soft strip معنایی | `#e0f2fe` / `#fff4e0` / `#dcfce7` | فیلتر فعال، SLA نزدیک، بنر نقش |
| Ink | متن اصلی `rgba(0,0,0,0.87)`؛ muted `0.6`؛ لینک متنی `#0369a1`؛ accent navy `#0c4a6e` | — |

**قفل:** هیچ purple / cream / glow. عمق حداکثر elevation AppBar=1 و hover کارت=2. مؤسسه بماند؛ فقط آبی روشن + سرمه‌ای برای حیات بصری.

### ۳.۲ تایپ (قوی‌تر از قفل قبلی)

| سطح | اندازه / وزن | کاربرد بازطراحی |
|---|---|---|
| Page title | `h5` 24px / **700** | همیشه + یک خط `body2` نقش‌آگاه |
| KPI number | **32–36px / 800** (`tnum`) | نه `h5` لاغر فعلی |
| KPI label | `subtitle2` / 500 muted | بالای عدد |
| Card title | `subtitle1` / 700 · `line-clamp-2` + Tooltip | کارتابل |
| Meta label | `caption` muted | شبکهٔ Field کارورزی |
| Meta value | `body2` / 600 | شبکهٔ Field |
| Nav item | `body2` / 500؛ selected 600 + primary-dark | سایدبار |

فونت: Vazirmatn (+ Tahoma fallback طبق DESIGN_SYSTEM).

### ۳.۳ فاصله و تراکم

- صفحه: `p: 3` دسکتاپ / `p: 2` موبایل
- فاصلهٔ بخش‌ها: `24px`؛ داخل کارت: `16px`؛ بین کارت‌ها: `12–16px` (نه `8px` تخت بی‌ساختار)
- کارتابل عملیاتی: `maxWidth: 1040`؛ داشبورد/گزارش: `1400`
- تراکم پیش‌فرض **comfortable**؛ compact فقط از L4 پروفایل روی جداول گزارش/کاربران

### ۳.۴ Elevation و chrome کارتابل

- کارت کارتابل: outlined + radius 12 + padding 16؛ ردیف بالا: کد رهگیری `tnum` + StatusBadge + SLA
- نوار فیلتر: Paper outlined `p: 1.5` با Tabs وضعیت + TextField جستجو + «پاک‌کردن فیلترها»
- Drawer داوری: هدر چسبان (عنوان + badge) · بدنه اسکرول · فوتر چسبان دکمه‌های Fitts

### ۳.۵ KPI مثل کارورزی

- کاشی‌ها فقط از `rep-01` (`total` + کلیدهای `byStatus`)؛ عدد درشت رنگی معنایی؛ **کلیک → مسیر مرتبط با فیلتر**
- برای نقش expert: ۲ KPI مشتق از همان `byStatus` (مثلاً `UNDER_REVIEW` / `RE_REVIEW`) + کارت CTA «ورود به کارتابل داوری» — بدون KPI اختراعی

### ۳.۶ قرارداد داده فاز B

فقط فیلدهای DTO/گزارش واقعی (`openapi.yaml` + `dto.ts` + `miscService` rep-01). **ممنوع:** `review_due_at` و هر فیلد SLA/KPI که BE ندارد.

| کامپوننت | props مجاز (از DTO واقعی) | ممنوع / موکول |
|---|---|---|
| `KnowledgeCaseCard` | از نقش: **Author** `id`, `title`, `status`, `return_reason`, `correction_deadline_at`, `final_score` · **Expert** `id`, `title`, `body`, `type_id`, `area_id`, `branch_id`, `status`, `attachments` (+ هر فیلد باقی‌ماندهٔ row که `toExpertReviewDto` strip نکرده، مثل `summary`/`version` در صورت حضور) · **Manager** `id`, `title`, `status`, `author_id`, `organ_path`, `final_score`, `open_reports` · UI-only: `onOpen`, `primaryActionLabel` | `review_due_at` · نام نویسنده در صف expert · invent meta |
| `StatTile` | `label` (UI) · `value` از `rep-01.total` یا `rep-01.byStatus[<STATUS>]` · `accent` از توکن §۳.۱ · `onClick` → route/filter | میانگین، نرخ، SLA count، KPI خارج از `total`/`byStatus` |
| `KartablFilterBar` | `statusTabs[]` فقط از enum وضعیت واقعی همان صف · `search` روی `title`/`id` · `value`/`onChange`/`onClear` (UI) · شمارش تب = `items.filter` سمت کلاینت یا `byStatus` اگر همان گزارش در صفحه باشد | فیلتر تاریخ/مهلت داوری بدون فیلد BE · query param جعلی |
| `ReviewDrawer` | محتوا از **ExpertReviewDto** (یا GET دانش هم‌نقش): `id`, `title`, `body`, `status`, `type_id`, `area_id`, `branch_id`, `attachments` · diff از `body` (+ `previous_body` فقط اگر API واقعاً بدهد؛ وگرنه stub خالی بدون invent) · تصمیم **ReviewDecisionInput**: `decision`, `score`, `reason`, `merge_target_id` | هویت نویسنده · `review_due_at` · مبلغ/eligibility از کلاینت |

**SLA tag:** فقط `correction_deadline_at` (مهلت / ≤۴۸س / گذشته). اگر null → بدون تگ SLA. **نه** `review_due_at`.

---

## ۴. الگوهای مشترک بازطراحی‌شده

### ۴.۱ Shell

```
[AppBar 64]  عنوان کوتاه «مدیریت دانش» | نقش فعال (caption) | UserMenu
[Sidebar 260 راست]  گروه «عملیاتی» / «مرجع» / «راهبری» + آیکون هر آیتم + selected نوار
[Main]  Breadcrumb (غیر از /) → PageHeader نقش‌آگاه → محتوا
```

- ترتیب NAV فعلی تخت است؛ بازطراحی: گروه‌بندی منطقی + آیکون Material.
- موبایل: temporary drawer؛ همان selected.

### ۴.۲ Kartabl (استاندارد محصول)

1. PageHeader (هدف یک‌خطی نقش‌آگاه)
2. FilterBar (تب وضعیت + جستجو + تاریخ + clear)
3. Stack کارت‌ها یا Empty/Error/Loading
4. هر کارت: کد · عنوان · شاخه/دسته · StatusBadge · SLA · اقدام اصلی
5. اقدام سنگین → Drawer (نه Dialog متن)

### ۴.۳ Filters

- Tabs برای وضعیت‌های پرتکرار همان صف (نه همهٔ ۱۷ وضعیت)
- جستجو روی عنوان/کد
- clear همیشه مرئی وقتی فیلتر ≠ پیش‌فرض

### ۴.۴ Drawer review

- عرض طبق DESIGN_SYSTEM §3.3
- Diff اجباری برای `RE_REVIEW` / `PENDING_MERGE`
- هویت نویسنده در F03 مخفی
- فوتر: تأیید | بازگردانی | فاصله ≥24px | رد (Dialog تأیید)

### ۴.۵ Status + SLA

- Chip فقط از `statusMeta` + marker غیررنگی
- SLA سه‌حالته فقط از `correction_deadline_at` (مهلت / ≤۴۸س / گذشته)؛ null = بدون تگ؛ **نه** `review_due_at`

### ۴.۶ StateViews

- Loading اول: spinner مرکز؛ refetch: Skeleton هم‌ارتفاع کارت
- Empty: آیکون + متن + یک CTA مرتبط
- Error: متن فارسی قفل‌شده + تلاش مجدد (جز 403)

---

## ۵. صفحه به صفحه — مشخصات بازطراحی (۱۱ مسیر)

ترتیب = `DESIGN_SYSTEM` §۴.

---

### ۵.۱ `/` — داشبورد KPI

**وضعیت فعلی:** چهار Card outlined با عدد `h5`؛ بدون خوش‌آمد نقش، بدون کلیک، بدون میان‌بر؛ خالی = Empty ساده.

**مرجع کارورزی:** `DashboardPage` — خوش‌آمد + نام نقش؛ `StatCard` کلیک‌پذیر با رنگ معنایی؛ expert: CTA ورود کارتابل.

**بریف بازطراحی (بالا→پایین):**
1. خوش‌آمد: «سلام {نام} — {برچسب نقش فعال}»
2. نوار میان‌بر نقش‌محور (۱–۳ دکمه؛ Hide بدون مجوز)
3. شبکه KPI ۴تایی (کل / منتشر / در داوری / بازگردانده) — عدد ۸۰۰ وزن، لبهٔ رنگی، کلیک به صف/گزارش
4. بخش «نیاز به اقدام» (لیست حداکثر ۵ کارت فشرده از صف نقش) یا Empty راهنما
5. Loading / Empty («هنوز دانشی نیست» + CTA ثبت اگر author) / Error

**نقش:** manager/admin = KPI+گزارش؛ expert = صف داوری؛ author = پیش‌نویس/بازگشتی؛ reader → redirect حس جستجو.

| لنز | شکاف critical |
|---|---|
| UI | عدد KPI کم‌وزن؛ بدون لبه/رنگ معنایی |
| UX | داشبورد بن‌بست است؛ کلیک و میان‌بر ندارد |
| System | یک layout برای همه نقش‌ها؛ section فقط reports |
| Graphic | سطح تخت سفید روی سفید؛ بدون chrome |

---

### ۵.۲ `/author` — کارتابل / ثبت دانش (F01)

**وضعیت فعلی:** Stepper + فرم داخل یک Paper؛ زیرش لیست Paper نازک title+badge بدون SLA/فیلتر/اقدام اصلاح.

**مرجع کارورزی:** کارت پرونده با Field grid؛ تفکیک «ایجاد» از «پیگیری»؛ دکمه‌های واضح پیش‌نویس/ارسال.

**بریف:**
1. Header + تب‌های صفحه: «ثبت دانش» | «دانش‌های من»
2. تب ثبت: کارت خلاصه HRM قفل‌شده → Stepper → فرم؛ نوار ذخیره (پیش‌نویس secondary / ارسال primary)
3. تب لیست: FilterBar (پیش‌نویس / بازگشتی / در جریان / منتشر) + کارت‌ها با کد، عنوان، شاخه، Status، SLA اصلاح، CTA «ادامه / ویرایش»
4. Empty لیست: CTA «شروع ثبت»
5. validation-error زیر فیلد + ErrorBlock سراسری

| لنز | شکاف |
|---|---|
| UI | لیست بدون متادیتا/SLA؛ فرم و لیست در یک ستون شلوغ |
| UX | بازگشت اصلاح مسیر واضح ندارد |
| System | FilterBar مشترک وجود ندارد |
| Graphic | کارت‌ها شبیه ردیف خام |

---

### ۵.۳ `/expert` — کارتابل خبره (F03)

**وضعیت فعلی:** کارت کم‌عمق title+body snip+badge+دکمه؛ Drawer خوب است ولی لیست بدون فیلتر/SLA/شبکه Field؛ بدون شمارنده صف.

**مرجع کارورزی:** `KartablPage` — متادیتا Grid، Chip مرحله، سه دکمه تصمیم روی کارت یا در کنترلر بررسی.

**بریف:**
1. Header + شمارنده «N پرونده در صف»
2. FilterBar: در داوری / داوری مجدد / ادغام + جستجو
3. کارت غنی: عنوان · شاخه/حوزه · Status (+RE_REVIEW marker) · SLA داوری · بدون نام نویسنده
4. CTA «باز کردن داوری» → Drawer (diff، امتیاز، علت، Fitts)
5. Empty: «کارتابل داوری خالی است.»

| لنز | شکاف |
|---|---|
| UI | کارت بدون Field grid / SLA |
| UX | اولویت مهلت دیده نمی‌شود |
| System | الگوی kartabl مشترک پیاده نشده |
| Graphic | تصمیم‌ها فقط داخل Drawer؛ لیست بی‌رمق |

---

### ۵.۴ `/branches` — درخت / صف شاخه (F02)

**وضعیت فعلی:** دو لیست Paper تخت؛ درخت واقعی نیست؛ صف پیشنهاد دکمه تأیید/رد دارد ولی بدون سلسله‌مراتب بصری.

**مرجع کارورزی:** جداسازی «صف اقدام» از «مرجع»؛ کارت اقدام با تصمیم؛ تراکم لیست واضح.

**بریف:**
1. Header
2. بخش A — «صف پیشنهاد شاخه (F02)»: کارت‌ها با نام، والد پیشنهادی، Status PENDING_BRANCH، تأیید/رد (رد→Dialog علت)
3. بخش B — «درخت فعال»: TreeView یا لیست تورفته با خطوط راهنما RTL (نه فقط parent_id متنی)
4. Empty جدا برای هر بخش
5. مدیر تیم: تأکید روی صف؛ عضو تیم همان صف

| لنز | شکاف |
|---|---|
| UI | درخت تخت؛ بدون تورفتگی/connector |
| UX | صف و مرجع هم‌وزن‌اند؛ صف باید بالاتر باشد |
| System | دو useApi بدون اسکلت مشترک صف |
| Graphic | حس «ادمین لیست» نه دانش‌نامه |

---

### ۵.۵ `/search` — دانش‌ها / جستجو (F04)

**وضعیت فعلی:** یک TextField + دکمه؛ نتایج Paper نازک؛ فرم امتیاز زیر لیست بدون Drawer/صفحه جزئیات.

**مرجع کارورزی:** جستجو/لیست با کارت خوانا؛ اقدام ثانویه واضح.

**بریف:**
1. Hero جستجو: فیلد بزرگ + دکمه؛ تراشهٔ فیلتر (شاخه، نوع، بازه امتیاز)
2. نتایج: کارت عنوان · خلاصه ۲خط · امتیاز نهایی `tnum` · شاخه · Status PUBLISHED
3. کلیک کارت → پنل جزئیات (Drawer یا `/search/:id`): متن دانش + مشارکت (امتیاز/نظر/گزارش) با Hide نقش
4. Empty پس از جستجو vs حالت اولیه («عبارت را وارد کنید»)
5. Error شبکه/502 استاندارد

| لنز | شکاف |
|---|---|
| UI | بدون facets؛ جزئیات ضعیف |
| UX | امتیاز وسط لیست جریان را می‌شکند |
| System | fetch خام؛ الگوی Drawer جزئیات نیست |
| Graphic | نتایج شبیه note خام |

---

### ۵.۶ `/lifecycle` — چرخه عمر / آرشیو (F07)

**وضعیت فعلی:** فقط TextField شناسه + سه دکمه؛ صف EXPIRING/REVIEWING وجود ندارد.

**مرجع کارورزی:** صف کارتابل + Drawer تصمیم؛ نه فرم شناسهٔ کور.

**بریف:**
1. Header مدیر دانش
2. FilterBar: رو به انقضا / در بازبینی / آرشیو اخیر
3. کارت‌های دانش با تاریخ انقضا جلالی، SLA، Status
4. اقدام → Drawer تمدید/جایگزینی/آرشیو (آرشیو danger+confirm)
5. Empty صف؛ Error

| لنز | شکاف |
|---|---|
| UI | صفحه شبیه ابزارک فنی نه کارتابل |
| UX | کاربر باید id حفظ کند — ضدکارتابل |
| System | بدون list API در UI |
| Graphic | بدون timeline/انقضا بصری |

---

### ۵.۷ `/training` — اسناد آموزشی (F06)

**وضعیت فعلی:** فرم بالا + لیست Paper؛ تصمیم‌های ACTIVATE/… روی فرم ایجاد قاطی شده.

**مرجع کارورزی:** جدا کردن «ایجاد» از «مدیریت وضعیت لیست».

**بریف:**
1. Header + دکمه «بارگذاری سند» (باز کردن Panel/Drawer فرم)
2. جدول یا کارت‌ها: عنوان، نسخه، Status، تاریخ
3. اقدام ردیفی: فعال / غیرفعال / آرشیو (Hide) با confirm برای مخرب
4. Empty + Loading Skeleton ردیف

| لنز | شکاف |
|---|---|
| UI | فرم همیشه باز — شلوغ |
| UX | تصمیم وضعیت از ایجاد جدا نیست |
| System | STATUS_MAP موقت روی badge دانش |
| Graphic | لیست بدون سلسله |

---

### ۵.۸ `/settings` — تنظیمات L1–L4 (F05)

**وضعیت فعلی:** فقط DynamicForm؛ بدون لیست پارامتر، قفل، تاریخچه بصری.

**مرجع کارورزی:** صفحات تنظیمات/ادمین با بخش‌بندی واضح و حالت locked.

**بریف:**
1. Header + هشدار «فقط system_admin»
2. Tabs لایه L1|L2|L3|L4
3. جدول کلیدها: لایه، وضعیت قفل، به‌روزرسانی
4. Drawer ویرایش JSON + SAVE / LOCK / ROLLBACK (rollback+lock confirm)
5. 403 برای نقش دیگر: StateView کامل نه صفحه خالی فرم

| لنز | شکاف |
|---|---|
| UI | بدون IA لایه‌ها |
| UX | JSON کور بدون context |
| System | Loading/Empty لیست نیست |
| Graphic | فرم تک‌ستونه بی‌chrome |

---

### ۵.۹ `/users` — کاربران و دسترسی‌ها

**وضعیت فعلی:** جدول sticky با دادهٔ mock؛ وضعیت متنی؛ دکمه‌ها OK نسبی.

**مرجع کارورزی:** جداول عملیاتی فشرده + Chip وضعیت + فیلتر.

**بریف:**
1. Header + جستجو نام/نقش + فیلتر فعال/غیرفعال
2. جدول sticky ستون نام؛ Chip نقش؛ Chip فعال؛ organ LTR `tnum`
3. اقدامات Hide؛ soft-delete Dialog
4. Empty؛ بعداً اتصال API واقعی بدون تغییر layout

| لنز | شکاف |
|---|---|
| UI | وضعیت بدون Chip |
| UX | بدون فیلتر/جستجو |
| System | mock محلی — باید اسکلت StateViews API-ready باشد |
| Graphic | جدول خام admin |

---

### ۵.۱۰ `/reports` — گزارش‌ها REP-01..09

**وضعیت فعلی:** ۹ دکمهٔ `rep-0x`؛ جدول کلید/مقدار ژنریک.

**مرجع کارورزی:** داشبورد آماری با کارت و ناوبری هدفمند؛ گزارش‌ها با عنوان فارسی.

**بریف:**
1. Header
2. Nav گزارش: لیست/Tabs با **عنوان فارسی PRD** (نه فقط کد) + کد caption
3. برای REP-01: ردیف KPI بالای جدول
4. جدول sticky + export (componentAccess)
5. حالت‌ها: قبل از انتخاب راهنما؛ loading؛ empty؛ error

| لنز | شکاف |
|---|---|
| UI | کدهای انگلیسی به‌جای عنوان انسانی |
| UX | معنای گزارش کشف‌نشدنی است |
| System | SpecPresentationView فرعی؛ یک الگو برای همه REP |
| Graphic | دکمه‌های یکنواخت بدون سلسله |

---

### ۵.۱۱ `/profile` — پروفایل / تنظیمات شخصی

**وضعیت فعلی:** Paper ترجیحات L4؛ بدون کارت هویت کاربر/نقش.

**مرجع کارورزی:** نمایش هویت + نقش در بالای تجربه شخصی.

**بریف:**
1. کارت هویت: نام، نقش فعال، organ path (فقط‌خواندنی از session)
2. کارت ترجیحات L4 (تم/فونت/تراکم/تقویم) — همان منطق localStorage
3. لینک کمکی «خروج / سوییچ نقش» → UserMenu
4. Loading کوتاه اسکلت کارت

| لنز | شکاف |
|---|---|
| UI | فقط prefs؛ هویت غایب |
| UX | کاربر نمی‌فهمد L4 از L1–L3 جداست مگر متن کوچک |
| System | OK برای local prefs |
| Graphic | فرم تنظیمات عمومی |

---

## ۶. ماتریس نقش × صفحه — حس مورد انتظار

| نقش | حس غالب | صفحات سنگین | صفحات پنهان/ثانویه |
|---|---|---|---|
| `author` | «ثبت و پیگیری کار خودم» | `/author`, `/search`, `/profile` | settings/users/lifecycle مخفی |
| `reader` | «پیدا کن و مشارکت کن» | `/search`, `/profile` | کارتابل‌های عملیاتی مخفی |
| `expert` | «صف داوری با مهلت» | `/expert`, `/` (KPI صف), `/search` | settings مخفی |
| `kms_team_member` | «صف شاخه را خالی کن» | `/branches`, `/search` | lifecycle/settings |
| `kms_team_manager` | «عملیات تیم + آموزش + کاربر» | `/branches`, `/training`, `/users`, `/reports` | — |
| `knowledge_manager` | «پایش کیفیت و چرخه عمر» | `/`, `/lifecycle`, `/reports`, `/search` | settings سیستم معمولاً مخفی |
| `system_admin` | «پارامتر و دسترسی؛ بدون مداخله محتوا» | `/settings`, `/users`, `/reports`, `/` | داوری محتوا Hide |

**احساس مشترک پس از بازطراحی:** هر نقش با ورود به `/` بداند *الان چه باید بکند* (میان‌بر + KPI)، نه فقط چهار عدد ثابت.

---

## ۷. اولویت پیاده‌سازی FE بعد از تأیید HITL

هنوز **کد نزن** تا این سند تأیید شود. پس از تأیید:

### فاز A — Chrome (تأثیر سراسری) — **IMPLEMENTED (HITL Approved)**
1. AppShell: آیکون ناوبری، گروه منو، selected نوار primary، نمایش نقش در AppBar — done
2. PageHeader نقش‌آگاه (subtitle از نقش) — done
3. تقویت StateViews + Skeleton کارت استاندارد (`CaseCardSkeleton` / `LoadingBlock variant="cards"`) — done

### فاز B — الگوهای مشترک — **UNBLOCKED برای FE** (با قیود §۳.۶)
Gate داده قفل شد: SLA فقط `correction_deadline_at`؛ KPI فقط `rep-01.total` + `byStatus`؛ بدون invent فیلد.
4. `KartablFilterBar` + `KnowledgeCaseCard` (meta از DTO نقش، Status، SLA از `correction_deadline_at`)
5. `ReviewDrawer` مشترک expert/lifecycle (عرض، فوتر Fitts، diff slot؛ props §۳.۶)
6. KPI `StatTile` کلیک‌پذیر از `rep-01` only

### فاز C — صفحات عملیاتی (ترتیب §۴)
7. `/` داشبورد نقش‌محور
8. `/expert` سپس `/author`
9. `/branches` (صف اول، درخت دوم)
10. `/lifecycle` صف‌محور
11. `/search` نتایج + Drawer جزئیات

### فاز D — راهبری
12. `/reports` عناوین فارسی + KPI برای REP-01
13. `/training` جداسازی ایجاد/لیست
14. `/settings` tabs لایه + جدول
15. `/users` Chip+فیلتر
16. `/profile` کارت هویت

### فاز E — ممیزی
17. بازنویسی findings در `page-audit-state.json` برای مسیرهای لمس‌شده؛ evidence زنده؛ فقط بعد از `0 critical/0 major` وضعیت `approved`

---

## ۸. تفاوت با `DESIGN_SYSTEM.md` قبلی — چرا روی صفحه فرق می‌کند؟

| موضوع | DESIGN_SYSTEM قفل‌شده | این بازطراحی |
|---|---|---|
| هدف سند | قفل توکن/قانون تا FE منحرف نشود | **تجویز چیدمان و سلسله‌مراتب** تا UI شبیه اسکلت نباشد |
| پالت | IS sky صحیح | همان پالت + **لایه selected / KPI edge / filter strip** |
| داشبورد | «KPI داریم» | KPI درشت کلیک‌پذیر + خوش‌آمد نقش + میان‌بر مثل کارورزی |
| کارتابل | ساختار متنی در §3.3 | کارت Field-grid + FilterBar + SLA اجباری در UI |
| Shell | عرض و AppBar | گروه‌بندی منو، آیکون، نوار selected، نقش مرئی |
| صفحات ضعیف | مسیرها لیست شدند | هر ۱۱ مسیر wire مشخص برای FE |
| نتیجهٔ بصری | MF فعلی compliant ولی تخت | پس از پیاده‌سازی باید **در اسکرین‌شات** از کارورزی قابل‌تشخیصِ الگو باشد، نه کلون دامنه |

**خلاصه برای بهره‌بردار:** سند قبلی جلوی غلط‌رفتن رنگ را گرفت؛ این سند جلوی «UI بی‌هویت» را می‌گیرد. رنگ همان است — **وزن، تراکم، کارتابل، و نقش‌محوری** عوض می‌شود.

---

## ۹. یادداشت evidence (اختیاری زنده)

- تحلیل این دور بر اساس خواندن سورس `05-mf-kms` + مرجع `03-mf-internship` انجام شد.
- Peek مرورگر `localhost:5183/kms/` در این واحد اجباری نبود / به تأیید بالا‌بودن stack موکول شد؛ پس از پیاده‌سازی فاز A–C اسکرین اجباری است.

---

## ۱۰. درخواست HITL

لطفاً تأیید یا اصلاح این سند را اعلام کنید. تا تأیید:

- صفحات در `page-audit-state.json` برای این بازطراحی **re-approved نمی‌شوند**
- سورس `05-mf-kms` تغییر نمی‌کند
- پس از تأیید، فاز A از §۷ با `gss-frontend` شروع می‌شود و در صورت نیاز `DESIGN_SYSTEM.md` با ارجاع به این سند به‌روز می‌شود
