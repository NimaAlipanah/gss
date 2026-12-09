# KMS — گزارش تحویل نهایی (Phase 5 · Sprint-a1 Re-Verification)

**محصول:** `kms` (سرویس `05` · دامنه `education`)  
**اسپرینت:** `sprint-a1` (Stabilization & Audit Sprint 1)  
**تاریخ بازبینی:** `2026-12-09`  
**وضعیت فاز:** `verifying_delivery` — تمامی چک‌های قطعی PASS؛ متوقف در **HITL Gate #2** (`pending`)

---

## ۱. دروازهٔ ورودی QA (Hard Gate)

ورود به Phase 5 فقط پس از تأیید هر دو گزارش `gss-qa` مجاز است و در این اجرا **تأیید شد**:

| گزارش | مسیر | `overall_status` | `block_gss_verifier` |
|---|---|---|---|
| QA Report | `docs/ai-delivery/kms/qa-report.json` | **PASS** | `false` |
| Workflow Smoke Report | `docs/ai-delivery/kms/workflow-smoke-report.json` | **PASS** | `false` |
| Page Audit State | `docs/ai-delivery/kms/page-audit-state.json` | 10 مسیر Wave-4b (0 خطای کنسول/شبکه) | `false` |

---

## ۲. جدول چک‌های بازبینی قطعی (Re-run 2026-12-09)

همهٔ دستورات زیر مستقیماً توسط `gss-verifier` در تاریخ `2026-12-09` اجرا و ثبت شده‌اند:

| # | چک | دستور اجراشده | خروجی قطعی | Exit Code | نتیجه |
|---|---|---|---|---|---|
| 1 | Backend build (`tsc`) + چک `dist/` | `npm run build -w kms-service` + grep `from\s+['"]\.[^'"]*\.js['"]` در `services/assessment/05-kms/dist` | `> tsc` بدون خطا؛ `0` مورد import با پسوند `.js` در `dist/` | `0` | **PASS** |
| 2 | Backend unit & security tests | `npm test -w kms-service` | `tests 22, pass 22, fail 0, skipped 0` (شامل تست‌های bypass: B-48، B-49، §4.2، حذف authority، بدون secret → `403`، dual-engine) | `0` | **PASS** |
| 3 | Frontend build (`vite`) | `npm run build -w mf-kms` | `tsc --noEmit && vite build` — `✓ 12355 modules transformed`, `✓ built in 14.90s` (فقط هشدار غیرمسدودکنندهٔ chunk >500 kB) | `0` | **PASS** |
| 4 | قرارداد API ↔ IAM 1:1 | `node .cursor/skills/gss-provisioning-data-iam/scripts/validate-contracts.mjs docs/ai-delivery/kms .` | `api_access_rules: 75 INSERT(s) == 75 openapi operation(s) (1:1)`؛ `17 internal/flow\|jobs` قفل‌شده روی `flow_runtime_internal`؛ `68 spec JSON` معتبر | `0` | **PASS** |
| 5 | Backend Invariants & Gate H | `node .cursor/skills/gss-building-backend/scripts/check-backend-invariants.mjs services/assessment/05-kms` | build=`tsc`، بدون `esbuild`/JWT، `readWritePools`، `schemaReadiness` (Gate H read-only)، بدون DDL/GRANT در `src/`، callbackها با `x-internal-secret` | `0` | **PASS** |
| 6 | Frontend Invariants | `node .cursor/skills/gss-building-frontend/scripts/check-frontend-invariants.mjs --mf frontends/assessment/05-mf-kms` | `files_scanned: 37`؛ `shared_ui_guard: PASS` (`App.tsx:AuthGuard`)، `no_raw_http_bypass: PASS`، `rtl_compliance: PASS` (`dir="rtl"` + `Vazirmatn`) | `0` | **PASS** |
| 7 | Workflow Runtime Contract | `node .cursor/skills/gss-testing-qa/scripts/verify-workflow-runtime.mjs --product kms` | `overall_status: PASS`, `block_gss_verifier: false`؛ ۷ flow-spec بدون dangling/terminal error؛ ۳۹ callback با `x-internal-secret`؛ ۵/۷ `status_transitions: PASS` و ۲ legacy (`content.moderation.v1`, `training-docs.v1`) `SKIPPED` طبق §4.5 (B-52)؛ `monitor_history_compat: PASS` | `0` | **PASS** |
| 8 | Zone Boundaries | `node .cursor/skills/gss-verifying-delivery/scripts/check-delivery-boundaries.mjs . kms` | `Green: 1 \| Yellow: 0 \| Red: 0 \| other: 18`؛ `no Red Zone changes`؛ `no Yellow Zone files in product PR`؛ `PASS (0 error(s))` | `0` | **PASS** |

---

## ۳. خلاصهٔ پایدارسازی ۲۲ باگ اسپرینت `sprint-a1` (`B-31..B-52`)

از ۲۲ باگ ثبت‌شده در `docs/ai-delivery/kms/BACKLOG.md`: **۲۰ مورد `DONE`**، **۱ مورد `DONE (DOCUMENTED_PATCH)`** (`B-51`) و **۱ مورد `WON'T FIX`** (`B-45`) — بدون هیچ باگ باز:

| بازه | دامنه | وضعیت | خلاصهٔ اصلاحات و شواهد |
|---|---|---|---|
| `B-31..B-33` | UI Tokens / Digits / Identity | **DONE** | حذف hex هاردکد در `SoftWelcomeStrip` (`BRAND_HERO_START`/`END` در `kmsColors.ts`)؛ یکسان‌سازی ارقام KPI به لاتین + `tabular-nums` (`StatTile.tsx`)؛ حذف رشته‌های mock و اتصال هویت گام ۱ به `useAuth()` (`AuthorKartablPage.tsx`) |
| `B-34..B-43` | FE Error Mapping & IAM Gating | **DONE** | نگاشت فارسی `400 INVALID_USER_ID` در `useApi.ts`؛ گیت اختصاصی `componentAccess` برای `extend`/`replace`/`archive` (`LifecyclePage`)، `add-form` (`TrainingPage`, `UsersAccessPage`)، `decide-form` + hint نقش (`ExpertInboxPage`)، `lock`/`rollback` + `apiPut` (`SettingsPage`)، `refresh` + `StatusBadge` (`ReportsPage`)، ۴ کنترل ترجیحات + حذف متن مردهٔ «بارگذاری تصویر» (`ProfilePage`)؛ `apiGet` در `SearchPage`؛ دیالوگ تأیید حذف در `UsersAccessPage` |
| `B-44` | Workflow Runtime Env | **DONE** | تنظیم `FLOW_RUNTIME_SEND_BASE_URL=http://127.0.0.1:4032`؛ تأیید E2E تازه (`b13544d1-5302-4aeb-83a5-8d06729f2f58`) با HTTP `200` برای هر ۳ callback |
| `B-45` | Gateway Internal Path | **WON'T FIX** | با اتصال مستقیم flow-runtime به پورت داخلی `:4032` (الگوی کارورزی) دیگر در مسیر E2E نیست؛ نیاز به Platform Touch حذف شد |
| `B-46` | OpenAPI ↔ ACL Parity | **DONE** | افزودن ۹ مسیر داخلی Path-A به `openapi.yaml` و `sso-parts/02-iam-roles-and-api-access.sql` (`WHERE NOT EXISTS`)؛ برابری کامل `75 == 75` |
| `B-47` | State Machine §4.2 | **DONE** | تبدیل `stateMachine.ts` به validator خالص §4.2 (۲۰ گذار مجاز، ۹ گذار غیرمجاز ردشده در `tests/state-machine-4-2.test.ts`) |
| `B-48..B-50` | Backend Security / IDOR / Dual-Engine | **DONE** | `B-48`: رد fail-closed هدر غیر-UUID (`400 INVALID_USER_ID`)؛ `B-49`: گیت IDOR `canViewRow` روی `GET /knowledge/:id` و `/reviews/:knowledgeId` (+ ۸ تست در `tests/idor-knowledge.test.ts`)؛ `B-50`: حذف `transition()` بدون Runtime و مسیر دادن `decideReport` از Runtime (`409 NO_RUNTIME_INSTANCE`) |
| `B-51` | Platform Runtime Fail-Open | **DONE (DOCUMENTED_PATCH)** | پیشنهاد پچ مستندشده در `docs/ai-delivery/kms/yellow-patches/B-51-flow-runtime-send-fail-closed.md` (راهبرد b: `WARN` + `skipped_unconfigured`) برای PR جداگانهٔ Platform Touch |
| `B-52` | Legacy v1 Flow Specs | **DONE** | افزودن `meta.statusNodeMap` به ۴ اسپک فعال v1 و مستندسازی ۲ اسپک legacy در §4.5 |

---

## ۴. ممیزی مرزبندی Zone (Green / Yellow / Red)

### Green Zone (تغییرات مجاز محصول)
- `services/assessment/05-kms/**` — سرویس Express + TypeScript، `readWritePools`، Gate H (`schemaReadiness.ts`)، middleware امنیتی، callbackهای داخلی، ۲۲ تست واحد/امنیتی
- `frontends/assessment/05-mf-kms/**` — میکروفرانت React + Vite + MUI RTL، `AuthGuard`، گیت‌های `componentAccess`، ۱۱ مسیر
- `databases/assessment/05-kms/**` — `kms.schema.sql`، migrationهای idempotent، `sso-parts/` (۷۵ قانون `api_access_rules`)، `flow-data/`
- `specs/medu-apps/education/kms/**` — ۶۸ فایل spec JSON معتبر (شامل ۷ flow-spec و فرم‌های v2)
- `docs/ai-delivery/kms/**` — اسناد تحویل، `openapi.yaml`، گزارش‌های QA و این گزارش

### Yellow Zone (فقط مستند — بدون تغییر فایل پلتفرم در PR محصول)

ممیزی انطباق `state.json.yellow_zone_patches[]` با فایل‌های `docs/ai-delivery/kms/yellow-patches/`:

| فایل در `yellow-patches/` | ثبت در `state.json.yellow_zone_patches[]` | شاخهٔ پیشنهادی | وضعیت ممیزی |
|---|---|---|---|
| `gateway-route.md` | `apps/gateway/src/config/services.ts` | `platform/add-kms-gateway-proxy` | منطبق (هدف `:4032`) |
| `shell-tile.md` | `apps/shell` | `platform/add-kms-shell-tile` | منطبق (`:5183`) |
| `workspace-patch.md` | `package.json` + `sso-parts` | `platform/add-kms-workspaces` / `platform/add-kms-iam-seed` | منطبق (نکتهٔ جزئی مستندات: خط ۶ `workspace-patch.md` هنوز پورت قدیمی `:3024` را ذکر کرده؛ مقدار معتبر `:4032` در `gateway-route.md` و `state.json` است) |
| `B-51-flow-runtime-send-fail-closed.md` | `services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.ts` | `platform/flow-runtime-send-fail-closed` | منطبق (نیازمند Platform Touch جداگانه) |
| `shared-ui-switch.md` | *(ثبت‌نشده به‌عنوان entry جداگانه)* | `platform/add-kms-shared-ui-switch` | یادداشت اختیاری جایگزینی stand-inها و اتصال به Spec Kernel `:3016` (در حال حاضر `App.tsx` از `@integrated-systems/shared-ui` استفاده می‌کند) |

### Red Zone و وضعیت `git status`
- **Red Zone:** **۰ فایل تغییریافته** — `apps/gateway/**`، `services/general/**`، `apps/shell/**` و `databases/campaign/schema/sso.schema.sql` کاملاً دست‌نخورده‌اند.
- **تمایز مسیرهای `other: 18` در `check-delivery-boundaries.mjs`:** ۱۸ فایل تغییریافته در `.cursor/agents/*.md` و `.cursor/skills/**` ویرایش‌های حاکمیتیِ uncommitted کاربر از نوبت قبلی در working tree هستند و جزو diff محصول KMS یا نقض مرز Red/Yellow محسوب نمی‌شوند (`0` خطای مرزبندی، خروج `0`).

---

## ۵. خلاصهٔ E2E زنده، امنیت و ممیزی مرورگر (Wave-4b)

- **Workflow E2E زنده (PASS):** اجرای تازه روی دانش `33333333-aaaa-bbbb-cccc-000000000001` و نمونهٔ `b13544d1-5302-4aeb-83a5-8d06729f2f58` (`kms.knowledge.lifecycle.v2`): `start` (`201`) → `SUBMIT_STANDARD` (`200`) → callbackهای `:4032` (`knowledge-submitted: 200`, `round-entered: 200` با ۵ صندلی ACTIVE، `publish-applied: 200`) → وضعیت نهایی DB: `PUBLISHED` و ۵ انتساب `CANCELLED`؛ `Flow Monitor`: **۵ ردیف history و `0` مغایرت**.
- **آزمون‌های امنیتی زنده و واحد (PASS):**
  - `B-48`: تأیید زنده (`400 INVALID_USER_ID`) هم از طریق Gateway `:4000` با نشست واقعی SSO و هم مستقیم روی `:4032`.
  - `B-50`: تأیید زنده (`409 NO_RUNTIME_INSTANCE`) روی تصمیم گزارش محتوا بدون نمونهٔ فعال.
  - `B-49` (IDOR): تست زنده به دلیل نبود دو نشست UUID متمایز در پلتفرم مسدود (`BLOCKED-live`)، ولی گیت `knowledgeService.canViewRow` + **۸ تست واحد** (`tests/idor-knowledge.test.ts`) PASS هستند.
  - Callbackها بدون secret / با secret نادرست → `403`، وضعیت نامعتبر → `409`، replay با `idempotency_key` یکسان → idempotent.
- **ممیزی مرورگر (۱۰ مسیر، `:5183`):** همهٔ ۱۰ مسیر HTTP `200`، **`0` خطای کنسول**، **`0` درخواست شبکهٔ شکست‌خورده**؛ نمایش پیام فارسی `ErrorBlock` (`B-34`)، حذف متن mock (`B-33`)، پنهان‌سازی کنترل‌ها (`B-35`, `B-36`, `B-43`) و بارگذاری `/settings` (`B-40`) به‌صورت زنده تأیید شد.
- **شکاف شناخته‌شدهٔ پلتفرم (خارج از KMS):** در نشست واقعی SSO، Gateway مقدار `persons_ucid` غیر-UUID (مثلاً `CMPpr0001`) را در هدر `X-User-Id` تزریق می‌کند؛ سرویس KMS به‌صورت fail-closed با `400 INVALID_USER_ID` پاسخ می‌دهد (مطابق `B-48` و `B-34`). این شکاف نگاشت `persons_ucid → UUID` یک پیش‌نیاز پلتفرمی است (نه باگ KMS) و تا زمان رفع آن روی SSO/Gateway، مسیرهای دادهٔ مرورگر در محیط زنده به `CODE_EVIDENCE` و `B-49` زنده به `BLOCKED-live` محدود می‌مانند.

---

## ۶. ۲۰٪ باقی‌ماندهٔ انسانی (خارج از محدودهٔ خودکار)

1. حل نگاشت پلتفرمی `persons_ucid → UUID` در SSO/Gateway برای فعال‌سازی مسیرهای دادهٔ زندهٔ مرورگر و تست زندهٔ IDOR بین دو کاربر.
2. اعمال PRهای جداگانهٔ Yellow Zone (`platform/add-kms-gateway-proxy`, `platform/add-kms-shell-tile`, `platform/add-kms-iam-seed`, `platform/add-kms-workspaces`) و در صورت نیاز `platform/flow-runtime-send-fail-closed` (`B-51` با مجوز Platform Touch) و `platform/add-kms-shared-ui-switch`.
3. اصلاح عدد پورت قدیمی `:3024` به `:4032` در `yellow-patches/workspace-patch.md` هنگام باز کردن PR پلتفرم.
4. تنظیم نهایی برندینگ/محیط تولید (`FLOW_RUNTIME_INTERNAL_SECRET` غیرخالی، اتصال به Base Entity/HRM واقعی و بررسی نهایی صفحات پس از فعال شدن نشست UUID).

---

## ۷. HITL Gate #2 — توقف اجباری انسانی

بر اساس قوانین GSS، این گزارش و تمامی خروجی‌ها **صرفاً به‌صورت محلی** آماده‌اند و **هیچ `git push` یا باز کردن PR/MR** انجام نشده و حتی پس از تأیید Gate #2 بدون دستور صریح شما انجام نخواهد شد.

**لطفاً تصمیم خود را برای `hitl_approvals.gate_2` اعلام کنید:**
- `approved` — تأیید تحویل محلی اسپرینت `sprint-a1`
- یا `rejected` + موارد اصلاح مورد نظر
