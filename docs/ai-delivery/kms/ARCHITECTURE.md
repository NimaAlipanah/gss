# ARCHITECTURE — سامانه مدیریت دانش (KMS)

> Product: `kms` · Domain: `education` · فاز ۲ GSS (`gss-architecting-solution`)
> ورودی: `PRD.md`, `requirements.json`, `open-questions.md` (D1–D11)
> قوانین الزامی: `.cursor/rules/gss-is-invariants.mdc`

## TOC

1. هویت سرویس و پورت‌ها
2. احراز هویت و امنیت (Fail-Closed)
3. نقش‌ها و `organ_path`
4. محرمانگی سطری و ستونی (DTO)
5. Flow در برابر CRUD
6. Jobهای زمان‌بندی
7. ماتریس Green / Yellow / Red
8. قرارداد API و Gate H
9. Feature Flags فاز ۱

---

## ۱. هویت سرویس و پورت‌ها

| مورد | مقدار | دلیل |
|---|---|---|
| شماره سرویس | **`05`** | آزاد پس از `00` (SSO/IAM)، `02` (Base Entity)، `03` (Flow / internship)، `04` (legal-inquiry / flow-monitor) در `templates/is-monorepo` و `reference` |
| سرویس بک‌اند | `services/assessment/05-kms/` | Green Zone |
| میکروفرانت | `frontends/assessment/05-mf-kms/` | Green Zone |
| دیتابیس SQL | `databases/assessment/05-kms/` | Green Zone |
| اسپک | `specs/medu-apps/education/kms/` | Green Zone |
| پورت سرویس | **`4032`** | پس از internship=`4012` و legal-inquiry=`4031`؛ `3024` با MF استعلامات برخورد داشت |
| پورت MF (Vite) | **`5183`** | آزاد پس از `5176`/`5177`/`5182` |
| نام DB | **`kms`** | دیتابیس PostgreSQL مستقل؛ در env campaign می‌توان alias `campaign_kms` داشت |
| Pools | `readWritePools = { read, write }` | الزام IS |
| پروکسی فرانت | `/api` → Gateway `:4000` | تماس مستقیم فرانت به سرویس ممنوع |

### پورت‌های پلتفرم (مصرف، نه تداخل)

| سرویس | پورت |
|---|---|
| Gateway | `4000` |
| SSO / IAM | `3002` / `3003` |
| Base Entity | `4001` |
| Flow Runtime / Admin / Monitor | `4021` / `4022` / `4023` |
| Shell | `5173` |

---

## ۲. احراز هویت و امنیت

- هویت کاربر فقط از **my.medu (SSO)** و نشست **Redis** با کلید `sess:<id>` و کوکی **HttpOnly** به نام `_lsr`.
- **ممنوع:** ساخت توکن محلی، گذرواژه یک‌بارمصرف، یا هر مکانیزم احراز جایگزین نشست.
- همهٔ درخواست‌های API از مسیر `/api/v1/*` و فقط از طریق Gateway (`:4000`).
- سرویس فقط به هدرهای تزریقی Gateway اعتماد می‌کند: `X-User-Id`, `X-Username`, `X-Active-Role`, `X-User-Roles`, `X-Workspace-Id`.
- سیاست دسترسی: **Fail-Closed / Default-Deny** — هر endpoint بدون ردیف در `api_access_rules` → **403**.
- هیچ فیلد بیزینسی (وضعیت، امتیاز، eligibility، سطح سازمانی، `organ_path`) از body/query کلاینت قابل‌اعتماد نیست؛ همیشه روی سرور derive/re-validate.
- **D6:** هیچ endpoint برای «تغییر مستقیم وضعیت» توسط `system_admin` وجود ندارد؛ همهٔ گذارها فقط از State Machine / Flow callbacks.

### کال‌بک‌های Flow

- مسیر قرارداد: `/api/v1/kms/internal/flow/*`
- هدر اجباری: `x-internal-secret` = `FLOW_RUNTIME_INTERNAL_SECRET` (مشترک بین flow-runtime و سرویس)
- mount قبل از auth عادی؛ بدون secret و بدون business gate روی DB → **بدون side-effect**
- کال‌بک‌ها **idempotent** و fail-closed

---

## ۳. نقش‌ها و `organ_path`

قالب: `apps.kms.roles.<role>@<organ_path>[#tag]`

| نقش سند | `role_spec` | سطح‌های مجاز | نمونه فاز ۱ (فعال) | Feature Flag سطوح ۳–۵ |
|---|---|---|---|---|
| مدیر سیستم | `apps.kms.roles.system_admin` | ۲ | `apps.kms.roles.system_admin@IR2O2` | — |
| مدیر دانش | `apps.kms.roles.knowledge_manager` | ۲–۵ | `apps.kms.roles.knowledge_manager@IR2O2` | `kms.org-levels.enabled` |
| مدیر تیم مدیریت دانش ستاد | `apps.kms.roles.kms_team_manager` | ۲ | `apps.kms.roles.kms_team_manager@IR2O2` | — (فقط ستاد) |
| عضو تیم مدیریت دانش | `apps.kms.roles.kms_team_member` | ۲–۵ | `apps.kms.roles.kms_team_member@IR2O2` | `kms.org-levels.enabled` |
| خبره / داور | `apps.kms.roles.expert` | ۲–۵ | `apps.kms.roles.expert@IR2O2` | `kms.org-levels.enabled` |
| نویسنده / ثبت‌کننده | `apps.kms.roles.author` | ۲–۵ | `apps.kms.roles.author@IR2O2` | `kms.org-levels.enabled` |
| خواننده / مخاطب | `apps.kms.roles.reader` | ۲–۵ | `apps.kms.roles.reader@IR2O2` | `kms.org-levels.enabled` |

**D11:** `knowledge_manager` و `kms_team_manager` دو ردیف IAM مستقل‌اند؛ هم‌پوشانی اختیاری با تخصیص جدا.

**Territory:** از `organ_path` نشست استخراج می‌شود، نه از ورودی کلاینت.

**ارجاع (D2+D10):** فقط هم‌سطح؛ نبود خبره → کارتابل `knowledge_manager`؛ خارج‌سطح فقط با تأیید `knowledge_manager`.

---

## ۴. محرمانگی سطری و ستونی (DTO)

| DTO | مخاطب | فیلدهای حذف/ماسک‌شده |
|---|---|---|
| `ExpertReviewDto` | کارتابل خبره | هویت ثبت‌کننده، مشارکت‌کنندگان گروهی، کد ملی/پرسنلی، مسیر سازمانی ثبت‌کننده |
| `PublicKnowledgeDto` | خواننده عمومی | هویت داوران، امتیاز تک‌تک داوران، علت داوری فردی؛ فقط `final_score` (میانه) و متادیتای مجاز |
| `AuthorKnowledgeDto` | نویسنده | وضعیت، مهلت اصلاح، علت بازگردانی/رد؛ بدون هویت داوران |
| `ManagerKnowledgeDto` | مدیر دانش / تیم | هویت عملیاتی لازم برای پایش؛ امتیازهای تجمیعی؛ بدون افشای غیرضروری به UI عمومی |

سرویس بر اساس `X-Active-Role` DTO مناسب را انتخاب می‌کند؛ کلاینت نمی‌تواند «نمای کامل» را درخواست کند.

---

## ۵. Flow در برابر CRUD

| قابلیت | تصمیم | دلیل |
|---|---|---|
| ثبت و داوری دانش (۱۷ حالت، F01/F03، ارجاع، ادغام) | **Flow** | چندبازیگر + State Machine + `task.send` |
| بررسی شاخه پیشنهادی (F02) | **Flow** (زیرفلو / task) | تصمیم چندوضعیتی روی شاخه + ادامه فرایند دانش |
| بررسی نظر و گزارش محتوای نامناسب | **Flow** | کارتابل خبره + SLA + گذار به `BLOCKED` / `AUTO_BLOCKED_REPORTS` |
| چرخه عمر انقضا / تمدید / آرشیو (F07) | **Flow** | گذارهای `EXPIRING`→`REVIEWING`→`PUBLISHED|ARCHIVED` با ارجاع به `knowledge_manager` (D9) |
| اسناد آموزشی خبرگان — فعال‌سازی/آرشیو (F06) | **Flow** (سبک) | ماشین وضعیت سند + اعلان |
| CRUD پیش‌نویس دانش، لیست من، آپلود فایل | **CRUD** | تک‌بازیگر |
| جستجوی FTS دانش منتشرشده / مشابه | **CRUD** (Query) | بدون گذار وضعیت |
| تنظیمات L1–L4 + Lock + Rollback (F05) | **CRUD** | mutation با ACL لایه؛ بدون Flow |
| گزارش‌های REP-01…REP-09 + export | **CRUD** (Query) | خواندنی |
| استعلام HRM/سیدا از طریق Base Entity `:4001` | **CRUD**/proxy | خواندنی؛ نتیجه در سرور validate |
| Import مهاجرت (`MigrationRecord`) | **CRUD** | آماده‌سازی D7؛ اجرای واقعی خارج از استقرار اولیه |
| اعلان داخلی کارتابل | **CRUD** + صف | کانال اصلی؛ messenger بله پشت Flag (D8) |

### کال‌بک‌های داخلی پیشنهادی (`task.send`)

| مسیر | رویداد |
|---|---|
| `POST /api/v1/kms/internal/flow/knowledge-submitted` | ارسال دانش |
| `POST /api/v1/kms/internal/flow/review-decided` | تصمیم داوری |
| `POST /api/v1/kms/internal/flow/branch-decided` | تأیید/رد شاخه |
| `POST /api/v1/kms/internal/flow/comment-moderated` | تأیید/رد نظر |
| `POST /api/v1/kms/internal/flow/content-report-decided` | تصمیم گزارش محتوا |
| `POST /api/v1/kms/internal/flow/lifecycle-transition` | انقضا/تمدید/آرشیو |
| `POST /api/v1/kms/internal/flow/training-doc-status` | تغییر وضعیت سند آموزشی |

همه با `x-internal-secret` + re-validate روی DB.

---

## ۶. Jobهای زمان‌بندی

| Job | زمان‌بند | عمل |
|---|---|---|
| JOB-01 | SLA داوری | یادآوری به خبره + لاگ |
| JOB-02 | پس از یادآوری | انتقال به خبره کم‌بار هم‌حوزه؛ در نبود خبره → `knowledge_manager` (D10) |
| JOB-03 | مهلت اصلاح | هشدار؛ پایان مهلت → اکثریت؟ `RE_REVIEW` : `AUTO_REJECTED` |
| JOB-04 | انقضا | `PUBLISHED`→`EXPIRING`→ارجاع `knowledge_manager` (D9)→`REVIEWING` |
| JOB-05 | آستانه گزارش | `AUTO_BLOCKED_REPORTS` |
| JOB-06 | مشوقین | فقط ثبت `IncentiveSubmission` (Flag خاموش — D4) |
| JOB-07 | پیام‌رسان بله | مصرف صف؛ بدون توکن واقعی اگر Flag خاموش (D8) |

اجرای Jobها داخل سرویس `05-kms` (scheduler داخلی یا trigger از Flow Monitor)؛ خروجی فقط از مسیر State Machine.

---

## ۷. ماتریس Green / Yellow / Red

### 🟢 Green Zone (PR محصول)

| مسیر | محتوا |
|---|---|
| `services/assessment/05-kms/**` | Express+TS، routes، jobs، flow callbacks، `readWritePools`, Gate H |
| `frontends/assessment/05-mf-kms/**` | React+Vite+MUI RTL، AuthGuard، forms F01–F07، kartabl |
| `databases/assessment/05-kms/**` | DDL/seed idempotent جدید |
| `specs/medu-apps/education/kms/**` | flow specs + form/presentation JSON |
| `docs/ai-delivery/kms/**` | آرته‌فکت‌های delivery |

### 🟡 Yellow Zone (پچ پیشنهادی جدا — `platform/*`، ≤۵ فایل)

| فایل | هدف | شاخه پیشنهادی |
|---|---|---|
| `apps/gateway/src/config/services.ts` | پروکسی `/api/v1/kms` → `05-kms:3024` | `platform/add-kms-gateway-proxy` |
| `apps/shell` (frontendUrls / tile) | ثبت کاشی MF `05-mf-kms` روی `:5183` | `platform/add-kms-shell-tile` |
| `sso-parts` (SQL seed IAM) | `iam_apps`, `api_access_rules`, نقش‌ها، `frontend_access_sections` | `platform/add-kms-iam-seed` |

### 🔴 Red Zone

**صفر تغییر.** هیچ لمسی به `services/general/*` یا `apps/gateway/src/middleware/**` یا `apps/gateway/src/lib/**`.

---

## ۸. قرارداد API و Gate H

- قرارداد کامل: `openapi.yaml` — همه مسیرها زیر `/api/v1/kms/*`.
- هر path/method یک ردیف آینده در `api_access_rules` (فاز ۳ب).
- **Gate H (`schemaReadiness`):** در استارتاپ فقط چک read-only آمادگی اسکیما؛ **هیچ** DDL/GRANT/seed توسط سرویس اجرا نمی‌شود.
- بیلد بک‌اند: فقط `tsc`؛ بدون پسوند `.js` در importهای `dist/`.
- UI: `AuthGuard` + `visible-sections`؛ فرم‌ها با `packages/shared-ui-base` و `componentAccess`.

---

## ۹. Feature Flags فاز ۱

| Flag | پیش‌فرض | اثر |
|---|---|---|
| `kms.org-levels.enabled` | `false` | فعال‌سازی استان/منطقه/مدرسه |
| `kms.commercial.enabled` | `false` | درگاه پرداخت / `COMMERCIAL_PENDING` |
| `kms.incentives.enabled` | `false` | ارسال واقعی مشوقین |
| `kms.external-harvest.enabled` | `false` | واکشی الفتا/چارسو |
| `kms.messenger.bale.enabled` | `false` | ارسال واقعی به بله (صف/لاگ همیشه آماده) |

---

## خلاصه تصمیمات الزام‌آور برای فاز ۳–۵

1. سرویس `05-kms` روی `:3024`، MF `:5183`، DB `kms`.
2. هفت نقش IAM با قالب `apps.kms.roles.*@organ_path`؛ فاز ۱ فقط `IR2O2`.
3. فرایندهای چندبازیگر → Flow Runtime؛ تنظیمات/گزارش/جستجو → CRUD.
4. محرمانگی با DTOهای جدا برای خبره و عمومی (D3).
5. Yellow فقط ۳ پچ مستند؛ Red صفر.
