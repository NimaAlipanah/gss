# WORKFLOW_RUNTIME_CONTRACT — KMS MVP-W1

> Product: `kms` · Domain: `education`  
> منبع الزام: `docs/ai-delivery/kms/PRD.md` (§۳.۲، §۳.۳، §۴، §۹)  
> وضعیت سند: **APPROVED** (HITL 2026-12-02)  
> مخاطب اجرا: `gss-workflow` (طراحی گراف واقعی Runtime)

---

## ۰. قرارداد خواندن این سند

| برچسب | معنی |
|---|---|
| **PRD** | الزام صریح سند محصول — تغییر فقط با تغییر PRD |
| **ARCH** | تصمیم معماری پیشنهادی برای MVP-W1 — الزام PRD نیست؛ با HITL قفل می‌شود |
| **OPEN** | هنوز HITL قطعی نشده؛ مقدار پیشنهادی در همان ردیف آمده |

هرجا PRD صریح قانون دارد همان حفظ می‌شود. هرجا قانون ندارد، تصمیم ARCH از الزام PRD جدا ثبت می‌شود.

---

## ۱. اصول موتور واحد (ARCH)

1. **Flow Runtime تنها موتور تصمیم‌گیری فرایند** است: گذار وضعیت دانش فقط از مسیر Instance فعال + callback معتبر.
2. سرویس محصول (`05-kms`) **منبع حقیقت داده** است (DB mirror وضعیت، assignment، امتیاز، audit). Runtime وضعیت را اعلام می‌کند؛ DB پس از gate سرور persist می‌کند.
3. **هیچ فیلد authority از کلاینت** (`status`, bypass, رأی جعلی، `gateOk`) اعتماد نمی‌شود — fail-closed.
4. موتور محصولی فعلی (`stateMachine.ts` + decide مستقیم) پس از فعال‌سازی گراف جدید **باید از مسیر تصمیم خارج شود**؛ فقط به عنوان validator هم‌خوانی یا migrate موقت مجاز است تا حذف کامل.
5. هر فرایند اصلی که به گذار دامنه منجر می‌شود **باید Instance داشته باشد**. SUBMIT بدون Instance موفق تلقی نمی‌شود (Runtime خاموش ⇒ شکست).

---

## ۲. قفل‌های Expert SLA و رأی‌گیری (MVP-W1)

### ۲.۱ مقادیر پیش‌فرض (منبع: F05 / Settings — نه هاردکد)

| کلید | پیش‌فرض | منبع | برچسب |
|---|---|---|---|
| مهلت داوری هر تخصیص | ۷۲ ساعت | F05 / SP-B-09 بازتفسیر زمانی | ARCH (عدد قفل HITL؛ PRD روزکاری ۷ دارد) |
| اخطار اول | ۲۴ ساعت | F05 | ARCH |
| اخطار دوم | ۴۸ ساعت | F05 | ARCH |
| حداکثر جایگزینی خودکار | ۳ | F05 / هم‌راستا با سقف عملیاتی | ARCH |
| تعداد خبرگان N (ستاد) | **۵** در seed اولیه؛ قابل تغییر از F05 | F05 / BUR-01 | PRD + HITL |

> تفاوت با جدول خام PRD: SP-B-09 در PRD «۷ روز کاری» است. برای MVP-W1 بهره‌بردار **۷۲ ساعت تقویمی + اخطار ۲۴/۴۸** را قفل کرده است. مقدار نهایی از Settings خوانده می‌شود؛ عدد بالا فقط seed اولیه است. seed تعداد خبره ستاد = **۵**.

### ۲.۲ قواعد قطعی رأی و انتشار

| قاعده | برچسب |
|---|---|
| `REJECT_FINAL` حتی از یک خبره ⇒ `REJECTED`؛ داوری موازی خاتمه؛ تایمرها لغو | PRD BIZ-03 / BUR-03 |
| `RETURN` حتی از یک خبره ⇒ `RETURNED` (اگر رد نهایی قبلاً ثبت نشده)؛ تایمرها لغو | PRD BIZ-04 / BUR-04 |
| انتشار فقط پس از تأیید **همه** N خبره + میانه امتیاز | PRD PRO-24/26، BUR-05 |
| عدم پاسخ‌گویی = رأی نیست؛ جایگزینی رأی تولید نمی‌کند | ARCH (هم‌راستا با «تأیید همه») |
| رأی ناقص مانع انتشار است | ARCH / تبعی PRD |

### ۲.۳ تایمر و جایگزینی

| قاعده | برچسب |
|---|---|
| تایمر **مستقل per assignment** (نه per knowledge) | ARCH |
| انقضای A فقط A را می‌بندد؛ جایگزین فقط همان جایگاه؛ N ثابت می‌ماند | ARCH |
| شمارنده جایگزینی **در سطح پرونده (case)** برای دور `UNDER_REVIEW` | ARCH |
| پس از ۳ جایگزینی ناموفق: وضعیت دامنه جدید ساخته نمی‌شود (`BURNED` ممنوع) | ARCH + HITL |
| علت عملیاتی: `EXPERT_REPLACEMENT_LIMIT_REACHED` | ARCH + HITL |
| پرونده خودکار `REJECTED` نمی‌شود | ARCH + HITL |
| خروج دائمی از داوری خودکار؛ مدیر دانش تعیین‌تکلیف می‌کند؛ شمارنده برای چرخه خودکار از صفر **بازنشانی نمی‌شود** | ARCH + HITL |
| شکل صف مدیر: وضعیت دامنه همان `UNDER_REVIEW` (یا `RE_REVIEW` اگر آنجا گیر کرده) + علت عملیاتی + assignmentها بسته + تایمرها لغو | ARCH + HITL |
| Snapshot Settings در **ورود به دور داوری** (`UNDER_REVIEW` یا شروع `RE_REVIEW`)؛ هر جایگزین از همان snapshot `due_at` می‌سازد | ARCH + HITL |
| شروع دور: تخصیص **N خبره هم‌زمان** (seed ستاد N=5) | ARCH + HITL |
| دامنه SLA خبره: فقط `UNDER_REVIEW` و `RE_REVIEW` — نه `PENDING_MERGE` | ARCH |
| `RE_REVIEW`: تایمر برای همان خبره بازگرداننده برقرار است؛ **جایگزینی خودکار ممنوع** (PRO-21)؛ عدم پاسخ ⇒ ارجاع مدیر دانش | PRD PRO-21 + ARCH |

### ۲.۴ تصمیم‌های مجاز مدیر پس از سقف جایگزینی (MVP) — قفل HITL

| تصمیم | اثر | برچسب |
|---|---|---|
| `MANUAL_ASSIGN_ONE` | تخصیص دستی یک خبره **خارج از شمارنده خودکار**؛ تایمر از snapshot دور. برای پروندهٔ گیرکرده در `RE_REVIEW` هم مجاز است تا خبرهٔ جایگزین دستی تعیین شود و پرونده در `HOLD` قفل نماند (بدون نقض سقف شمارندهٔ خودکار؛ auto-replace همچنان ممنوع). | ARCH + HITL |
| `HOLD` | نگه‌داشتن در صف مدیر؛ بدون تغییر وضعیت دامنه. اختیاری است؛ مسیر پیش‌فرض خروج از بن‌بست `RE_REVIEW` = `MANUAL_ASSIGN_ONE` نه ماندن اجباری در HOLD. | ARCH + HITL |
| `FORCE_RETURN` / `ESCALATE_REJECT` | فاز بعد؛ MVP اجباری نیست | ARCH (اختیاری) |

### ۲.۵ استقلال از مهلت اصلاح نویسنده

| | SLA خبره | مهلت اصلاح نویسنده |
|---|---|---|
| موضوع | داوری تخصیص | اصلاح پس از `RETURNED` |
| Job | JOB-01 / JOB-02 | JOB-03 |
| Event | `SLA_WARN_1`, `SLA_WARN_2`, `SLA_EXPIRE` | رویدادهای اصلاح جدا |
| شمارنده | جایگزینی خبره | SP-B-05 سقف بازگردانی |
| نتیجه انقضا | جایگزین یا مدیر دانش | اکثریت / `AUTO_REJECTED` / مدیر |

دو تایمر و دو شمارنده جدا — ادغام ممنوع. (PRD Jobها + ARCH)

### ۲.۶ کانال اخطار (فاز ۱)

| کانال | رفتار | برچسب |
|---|---|---|
| اعلان داخلی KMS | ثبت اجباری | PRD INT-09 |
| Bale | فقط صف + لاگ (JOB-07)؛ بدون توکن واقعی | PRD D8 |
| قالب‌ها | سه متن ساده: WARN_1 / WARN_2 / EXPIRE | ARCH |

---

## ۳. قرارداد تراکنش DB ↔ Runtime (مسیر A — MVP-W1)

**انتخاب: مسیر A** (ARCH). Outbox = نسخه بعد.

```
1. API intent (auth + ACL + validate) → درخواست Start به Runtime با idempotency_key
2. Runtime Instance ایجاد می‌کند → instanceId برمی‌گردد
3. callback داخلی (x-internal-secret + business gate) وضعیت/Instance را در DB می‌نویسد
4. شکست DB ⇒ بازیابی با همان idempotency_key (Reconcile اجباری)
5. Runtime خاموش یا Start ناموفق ⇒ SUBMIT/intent ناموفق (HTTP 5xx/503) — موفق تلقی نشود
```

الزامات:

- Idempotency روی Start و روی هر callback side-effect
- Reconcile job: Instance بدون mirror / mirror بدون Instance
- callback fail-closed: secret + gate روی ردیف DB؛ `continueOnError` ≠ امنیت

### ۳.۱ Eventهای SLA (Job → Runtime)

Job فقط Event می‌فرستد؛ **مستقیم وضعیت دانش را عوض نمی‌کند**.

| Event | زمان نسبی از start تخصیص | عمل Runtime |
|---|---|---|
| `SLA_WARN_1` | ۲۴h (از snapshot) | اعلان؛ بدون تغییر وضعیت دامنه |
| `SLA_WARN_2` | ۴۸h | اعلان |
| `SLA_EXPIRE` | ۷۲h | بستن assignment؛ شروع جایگزینی یا ارجاع مدیر |

Payload حداقلی:

```json
{
  "knowledge_id": "uuid",
  "assignment_id": "uuid",
  "expert_id": "uuid",
  "event_type": "SLA_WARN_1 | SLA_WARN_2 | SLA_EXPIRE",
  "due_at": "ISO-8601",
  "replacement_count": 0,
  "idempotency_key": "string",
  "round_snapshot_id": "uuid"
}
```

Runtime قبل از اعمال: assignment هنوز `ACTIVE` است و قبلاً منقضی/لغو نشده.

---

## ۴. نگاشت ۱۷ وضعیت PRD → Node / Transition Runtime

### ۴.۱ وضعیت‌ها = State Node

| # | PRD Status | NodeId پیشنهادی | نوع | پایانی؟ |
|---|---|---|---|---|
| 1 | `DRAFT` | `st.draft` | state | خیر |
| 2 | `PENDING_BRANCH` | `st.pending_branch` | userTask / state | خیر |
| 3 | `UNDER_REVIEW` | `st.under_review` | multi-userTask (N parallel) | خیر |
| 4 | `RETURNED` | `st.returned` | userTask (author) | خیر |
| 5 | `RE_REVIEW` | `st.re_review` | userTask (returner only) | خیر |
| 6 | `REJECTED` | `st.rejected` | end | **بله** |
| 7 | `PENDING_MERGE` | `st.pending_merge` | userTask | خیر |
| 8 | `MERGED` | `st.merged` | end | **بله** |
| 9 | `PUBLISHED` | `st.published` | state | خیر (خروجی دارد) |
| 10 | `EXPIRING` | `st.expiring` | state + timer | خیر |
| 11 | `REVIEWING` | `st.reviewing` | userTask (KM) | خیر |
| 12 | `ARCHIVED` | `st.archived` | end | **بله** |
| 13 | `BLOCKED` | `st.blocked` | end | **بله** |
| 14 | `RETURN_DEADLINE_EXPIRED` | `st.return_deadline_expired` | gateway | خیر |
| 15 | `AUTO_REJECTED` | `st.auto_rejected` | end | بله عملیاتی (معادل رد) |
| 16 | `AUTO_BLOCKED_REPORTS` | `st.auto_blocked_reports` | end | بله عملیاتی |
| 17 | `COMMERCIAL_PENDING` | `st.commercial_pending` | state (flag off فاز۱) | خیر |

**نکته:** `EXPERT_REPLACEMENT_LIMIT_REACHED` وضعیت دامنه نیست؛ فیلد/علت عملیاتی روی Knowledge یا صف مدیر است (ARCH).

### ۴.۲ Transitionهای PRD §۳.۳ → یال Runtime

| از | به | Trigger / Intent | شرط | EdgeId |
|---|---|---|---|---|
| `DRAFT` | `PENDING_BRANCH` | `SUBMIT` + شاخه پیشنهادی | فرم کامل | `e.submit_proposed_branch` |
| `DRAFT` | `UNDER_REVIEW` | `SUBMIT` + شاخه استاندارد | فرم کامل | `e.submit_standard` |
| `PENDING_BRANCH` | `UNDER_REVIEW` | `APPROVE_BRANCH` | PRO-09 | `e.branch_approve` |
| `PENDING_BRANCH` | `UNDER_REVIEW` | `REJECT_BRANCH` | PRO-10؛ ادامه با شاخه قبلی | `e.branch_reject_continue` |
| `UNDER_REVIEW` | `REJECTED` | `REJECT_FINAL` | یک خبره کافی | `e.reject_final` |
| `UNDER_REVIEW` | `RETURNED` | `RETURN` | یک خبره؛ بدون رد قبلی | `e.return` |
| `UNDER_REVIEW` | `PENDING_MERGE` | `PROPOSE_MERGE` | مقصد ادغام الزامی | `e.propose_merge` |
| `UNDER_REVIEW` | `PUBLISHED` | همه `APPROVE` + median | N تأیید کامل | `e.publish_all_approved` |
| `UNDER_REVIEW` | `UNDER_REVIEW` | `SLA_EXPIRE` / تکمیل ظرفیت | جایگزین هم‌سطح؛ یا صف KM پس از سقف | `e.replace_expert` |
| `RETURNED` | `RE_REVIEW` | `RESUBMIT_CORRECTION` | PRO-20 | `e.resubmit` |
| `RETURNED` | `RETURN_DEADLINE_EXPIRED` | JOB-03 expire | مهلت Settings | `e.correction_expired` |
| `RE_REVIEW` | `UNDER_REVIEW` | تصمیم نهایی نسخه اصلاحی | فقط خبره بازگرداننده PRO-21 | `e.rereview_to_under` |
| `RE_REVIEW` | `REJECTED` | `REJECT_FINAL` | BIZ-03 | `e.rereview_reject` |
| `PENDING_MERGE` | `MERGED` | اعمال ادغام | PRO-29/30 | `e.merge_apply` |
| `PUBLISHED` | `EXPIRING` | JOB-04 | SP-B-10 | `e.lifecycle_expiring` |
| `EXPIRING` | `REVIEWING` | اعلام مسئول بازبینی | D9 مدیر دانش | `e.lifecycle_reviewing` |
| `REVIEWING` | `PUBLISHED` | `EXTEND` | PRO-40 | `e.lifecycle_extend` |
| `REVIEWING` | `ARCHIVED` | `ARCHIVE` | PRO-41 | `e.lifecycle_archive` |
| `REVIEWING` | `ARCHIVED` | `REPLACE` (F07) | آرشیو دانش جاری + ثبت/پیوند دانش جایگزین | `e.lifecycle_replace` |
| `PUBLISHED` | `BLOCKED` | تأیید گزارش | PRO-37 | `e.report_block` |
| `PUBLISHED` | `AUTO_BLOCKED_REPORTS` | JOB-05 | SP-B-06 | `e.auto_block_reports` |
| `RETURN_DEADLINE_EXPIRED` | `RE_REVIEW` | اکثریت تأیید | §۹.۴ | `e.majority_rereview` |
| `RETURN_DEADLINE_EXPIRED` | `AUTO_REJECTED` | نبود اکثریت | §۹.۴ | `e.majority_auto_reject` |

گذارهای gateway تساوی/ناکافی (§۹.۴) → کارتابل `knowledge_manager` (D10) — Edge پیشنهادی: `e.deadline_to_km`.

### ۴.۳ هم‌خوانی با `stateMachine.ts` فعلی (بدهی فنی)

جدول کد فعلی با PRD §۳.۳ اختلاف دارد (نمونه: `UNDER_REVIEW→RE_REVIEW` مستقیم؛ نبود برخی یال‌های deadline). پس از تأیید این قرارداد، گراف Runtime و validator محصول باید **فقط از جدول §۴.۲** تبعیت کنند. اصلاح `stateMachine.ts` در فاز backend هم‌زمان با فعال‌سازی گراف.

### ۴.۴ زیر‌گراف موازی خبرگان (`st.under_review`)

```
enter UNDER_REVIEW
  → snapshot Settings (N, sla, warn1, warn2, maxReplace)
  → spawn N assignment tasks (parallel)
  → each assignment: timers WARN_1 / WARN_2 / EXPIRE
  → on APPROVE: mark seat done; if all seats APPROVE → PUBLISHED
  → on REJECT_FINAL (any): cancel siblings → REJECTED
  → on RETURN (any): cancel siblings → RETURNED
  → on PROPOSE_MERGE: cancel siblings → PENDING_MERGE
  → on SLA_EXPIRE (seat): if replacement_count < max → replace seat
                         else → set EXPERT_REPLACEMENT_LIMIT_REACHED → KM queue
```

`RE_REVIEW`: یک task فقط برای `returner_expert_id`؛ بدون auto-replace.

### ۴.۵ Legacy v1 specs

| Flow Key | دلیل Legacy | statusNodeMap |
|---|---|---|
| `kms.content.moderation.v1` | Superseded by v2: content-report decisions (`REPORT_CONTENT`, `REPORT_BLOCK`, `AUTO_BLOCK_REPORTS`) are embedded in `st.published` branches and resolve to `st.blocked` / `st.auto_blocked_reports`. No separate v1 flow instances in `flowEngine.ts` FLOW_KEYS_V1. | SKIPPED by design — no statusNodeMap added. |
| `kms.training-docs.v1` | F06 training-docs lifecycle is a separate domain (expert training documents), not part of the 17-status knowledge lifecycle. No reference in `flowEngine.ts` or v2 `supersedes` list. | SKIPPED by design — no statusNodeMap added. |

Both specs remain PUBLISHED in `flow_orchestrator` (seeded by `seed-workflow-kms.sql`); no retire SQL generated.

---

## ۵. مرز سرویس محصول در برابر Runtime

| مسئولیت | Owner |
|---|---|
| Start Instance، correlation، idempotency key | `05-kms` API |
| نگهداری گراف، userTask، event SLA | Flow Runtime |
| Persist وضعیت، assignment، score، audit | `05-kms` DB via callback |
| Job زمان‌دار (emit event) | `05-kms` jobs یا scheduler محصول |
| ACL / IDOR / strip bypass | `05-kms` همیشه قبل از intent و داخل callback gate |
| تصمیم بیزنسی نهایی گذار | Runtime + gate سرور روی mirror |

Callbackهای موجود ARCHITECTURE (نمونه):  
`/api/v1/kms/internal/flow/knowledge-submitted`, `review-decided`, `branch-decided`, …  
MVP-W1 باید callbackهای SLA و reconcile را اضافه کند بدون دست زدن به Red Zone پلتفرم.

---

## ۶. خارج از دامنه این قرارداد (عمداً)

- ارسال واقعی Bale / مشوقین / commercial
- Outbox تراکنشی (نسخه بعد مسیر A)
- بازنشانی شمارنده جایگزینی پس از سقف (رد شده مگر HITL خلاف بگوید)
- وضعیت دامنه `BURNED`
- اعمال SLA ۷۲h روی `PENDING_MERGE`
- Platform Touch روی `services/general/**` یا middleware Gateway

---

## ۷. چک‌لیست تأیید HITL

- [x] مسیر A + Idempotency/Reconcile برای MVP-W1
- [x] Job → Event (`SLA_WARN_1/2`, `SLA_EXPIRE`)؛ Job وضعیت را عوض نمی‌کند
- [x] ۷۲h / ۲۴h / ۴۸h / سقف ۳ از Settings با snapshot در شروع دور
- [x] تایمر per-assignment؛ N ثابت؛ تأیید همه برای انتشار
- [x] بدون وضعیت `BURNED`؛ علت `EXPERT_REPLACEMENT_LIMIT_REACHED`
- [x] پس از سقف: خروج دائمی از داوری خودکار؛ مدیر تعیین‌تکلیف؛ بدون auto-REJECT
- [x] صف مدیر روی همان وضعیت دامنه + علت عملیاتی
- [x] `RE_REVIEW` بدون auto-replace (PRO-21)؛ `MANUAL_ASSIGN_ONE` برای خروج از بن‌بست مجاز
- [x] SLA خبره فقط `UNDER_REVIEW` + `RE_REVIEW`
- [x] جدول §۴.۱ و §۴.۲ مبنای گراف (نه `stateMachine.ts` فعلی) — شامل `REPLACE`
- [x] N خبره هم‌زمان در شروع دور؛ seed ستاد = ۵ (F05)
- [x] تصمیم‌های MVP مدیر: `MANUAL_ASSIGN_ONE` + `HOLD` (HOLD اجباری نیست)

**امضا / تاریخ تأیید:** بهره‌بردار · 2026-12-02  
**اصلاحات تأیید:** (1) یال `REPLACE`، (2) `MANUAL_ASSIGN_ONE` روی `RE_REVIEW` گیرکرده، (3) seed N ستاد = ۵

---

## ۸. دستور کار بعدی (پس از APPROVED)

1. ~~`gss-workflow`: flow-spec ۱۷ node + یال‌های §۴.۲ + N-parallel~~ — **انجام شد** (`kms.knowledge.lifecycle.v2`)
2. ~~Seed `flow_orchestrator` idempotent (فایل جدید)~~ — **انجام شد** (`seed-workflow-kms-v2-runtime-contract.sql`)
3. `gss-backend`: مسیر A، حذف decide دوگانه، callback SLA، jobs — **انجام شد** (`05-kms` Path A unit; evidence در `state.json` → `building_backend`)
4. FE فقط intent API؛ بدون اعتماد به status کلاینت — پس از backend

---

*نسخه: 1.0-APPROVED · تاریخ تدوین: 2026-12-02 · تأیید HITL: 2026-12-02*
