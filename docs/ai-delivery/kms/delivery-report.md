# KMS — Delivery Report (Phase 5)

**محصول:** `kms` (NN=`05`)  
**تاریخ:** 2026-12-02  
**وضعیت فاز:** verifying_delivery — checks کامل؛ منتظر **HITL Gate #2**

## جدول چک‌ها

| # | چک | نتیجه | شواهد |
|---|-----|--------|--------|
| 1 | Backend build (`tsc`) | **PASS** | `npm run build` در `services/assessment/05-kms` → exit 0؛ `DIST_JS_IMPORT_HITS:0` |
| 2 | Frontend build (`vite`) | **PASS** | `npm run build` در `frontends/assessment/05-mf-kms` → `vite build` موفق |
| 3 | API ↔ ACL 1:1 | **PASS** | `validate-contracts.mjs` → `66 INSERT(s) == 66 openapi operation(s)` |
| 4 | Gate H | **PASS** | `schemaReadiness.ts` فقط SELECT read-only؛ invariants: `no CREATE TABLE / ALTER TABLE / GRANT in src/` |
| 5 | Zones | **PASS** | `check-delivery-boundaries.mjs` → Red=0، Yellow در product PR=0؛ Yellow فقط به‌صورت documented patches |
| 6 | Security DoD | **PASS** | spot-check: `GET /reviews/inbox` با `system_admin` → **403**؛ `POST /internal/flow/...` بدون secret → **401**؛ `POST /knowledge` با نقش admin (نقش غیرمجاز + payload bypass) → **403**؛ `stripClientBypass` در مسیر create/update نویسنده |
| 7 | Smoke (محیط حافظه/standalone) | **PARTIAL** | happy-path حافظه: داشبورد `rep-01` با seed، expert inbox با نقش `expert`=200، search published=200. Login کامل SSO/`_lsr` روی Gateway واقعی در این محیط اجرا نشد (نیاز به stack کامل IS). |

### خروجی دستورات قطعی

```
check-backend-invariants: PASS (0 error(s))
validate-contracts: PASS (0 error(s)) — 66 ops 1:1
npm run build (05-kms): exit 0 ; dist from './x.js' hits = 0
npm run build (05-mf-kms): exit 0
check-delivery-boundaries: PASS (پس از ثبت این گزارش)
```

Spot-check امنیتی (سرویس `:3024`، memory):

```
inbox (system_admin) → 403
internal/flow بدون x-internal-secret → 401
POST /knowledge با نقش غیرمجاز + فیلدهای bypass → 403
```

## فایل‌های Green Zone

- `services/assessment/05-kms/**` — Express+TS، Gate H، ACL fail-closed، flow callbacks، seed حافظهٔ dev
- `frontends/assessment/05-mf-kms/**` — MF RTL، AuthGuard، RouteSectionGuard، F01–F07، سوئیچر نقش mock
- `databases/assessment/05-kms/**` — schema، migration، sso-parts، seed flags
- `specs/medu-apps/education/kms/**` — forms/flows/presentations
- `docs/ai-delivery/kms/**` — PRD، ARCHITECTURE، openapi، PLAN، yellow-patches، این گزارش

## Yellow Zone (فقط مستند — PR جدا `platform/<desc>`)

| مسیر | شاخه پیشنهادی | هدف |
|------|----------------|-----|
| `apps/gateway/src/config/services.ts` | `platform/add-kms-gateway-proxy` | Proxy `/api/v1/kms` → `:3024` |
| `apps/shell` | `platform/add-kms-shell-tile` | کاشی Shell برای MF `:5183` |
| `sso-parts` / اعمال IAM SQL | `platform/add-kms-iam-seed` | seed نقش‌ها و `api_access_rules` |
| `package.json` workspaces | `platform/add-kms-workspaces` | افزودن workspaces سرویس/MF |
| `packages/shared-ui*` (اختیاری) | طبق `yellow-patches/shared-ui-switch.md` | جایگزینی stand-inهای محلی |

## Red Zone

**هیچ** — `services/general/*` و `apps/gateway/src/middleware|lib/**` دست نخورده‌اند.

## اصلاحات ACL قبل از Gate #2

دسترسی موقت `R.admin` از مسیرهای نقش‌محور مطابق `openapi.yaml` حذف شد:

- `GET /reviews/inbox` → فقط `expert`
- `POST /training-docs/:id/status` → فقط `kms_team_manager`
- هم‌راستا: inbox تصمیم داوری و create/list training بدون admin اضافه

## Smoke summary

| سناریو | نتیجه | یادداشت |
|--------|--------|---------|
| داشبورد KPIs (seed) | PASS | `KMS_ALLOW_MEMORY=1` |
| کارتابل خبره با نقش expert | PASS | HTTP 200 |
| کارتابل خبره با system_admin | PASS (deny) | HTTP 403 مطابق openapi |
| جستجوی منتشرشده (reader) | PASS | HTTP 200 |
| Login SSO کامل + cookie `_lsr` | SKIPPED | نیاز Gateway+SSO واقعی |
| Happy-path Flow Runtime واقعی | SKIPPED | در memory، advance با skip محلی |

**امتیاز تقریبی smoke قابل‌اجرا در این محیط:** ۴/۶ اجرا شد؛ ۲ مورد وابسته به پلتفرم کامل.

## ۲۰٪ باقی‌ماندهٔ انسانی

1. اعمال Yellow patches روی monorepo واقعی IS و merge PRهای `platform/*`
2. اتصال به Gateway `:4000` + Redis session + Base Entity / Flow Runtime واقعی
3. برندینگ نهایی و جایگزینی `shared-ui` stand-in با پکیج monorepo
4. تست پذیرش با حساب‌های seed کمپین روی stack کامل
5. تصمیم دامنهٔ edge (مدرسه مستقل، commercial flags خاموش)

---

## HITL Gate #2 — توقف اجباری

این گزارش برای تصمیم انسانی آماده است.

**لطفاً صریحاً اعلام کنید:**

- `approved` — باز کردن Green PR محصول + PRهای Yellow جدا  
- یا `rejected` + نکات اصلاح

تا دریافت تصمیم صریح، **هیچ PRی باز نمی‌شود.**
