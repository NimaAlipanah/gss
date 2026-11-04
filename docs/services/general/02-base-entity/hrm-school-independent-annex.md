# راهنما — مدرسه مستقل/اصلی و مدرسه ضمیمه (HRM)

## خلاصه

در سامانه برای رسیدن از «مدرسهٔ جاری» به «مدرسه‌ای که کادر/پرسنل از آن خوانده می‌شود» دو روش داریم:

| روش | ورودی | معیار تشخیص ضمیمه | منبع کادر / واحد اصلی |
|-----|--------|-------------------|------------------------|
| **Organ-base** | رکورد `organ` (Base Entity) | `local_id !== hrm.mainunit_id` | organ با `local_id = mainunit_id` |
| **Person-base** | ردیف ابلاغ HRM شخص (مثلاً مدیر) | `or_path !== or_main_path` | واحد با path = `or_main_path` |

**اصل طلایی:** مدرسهٔ ضمیمه مسیر سازمانی خودش را دارد، ولی پرسنل اداری/آموزشی و match مسیر HRM معمولاً از **مدرسهٔ اصلی** خوانده می‌شود — نه از organ ضمیمه.

Cursor rule مرتبط: `.cursor/rules/hrm-school-independent-annex.mdc`

---

## اصطلاحات

| اصطلاح | معنی |
|--------|------|
| **مستقل / اصلی** | واحدی که خودش منبع کادر است؛ ضمیمهٔ واحد دیگری نیست |
| **ضمیمه** | واحد وابسته؛ path جدا دارد ولی کادر از واحد اصلی resolve می‌شود |
| `local_id` | شناسهٔ واحد در organ (Base Entity) |
| `hrm.mainunit_id` | شناسهٔ واحد اصلی در JSON فیلد `organ.hrm` |
| `or_path` | مسیر سازمانی محل **همین** ابلاغ |
| `or_main_path` | مسیر سازمانی واحد **اصلی** فرد در همان ردیف ابلاغ |

---

## روش ۱ — Organ-base

### داده روی organ

روی هر مدرسه در Base Entity (`entity.ir_organs` و پاسخ API organ):

- `local_id` — شناسهٔ همین واحد
- `path` — مسیر سازمانی همین واحد (برای ضمیمه و اصلی **متفاوت** است)
- `hrm.mainunit_id` — واحد اصلی مرتبط در HRM
- (اختیاری) `hrm.dependencytype_id` — نوع وابستگی؛ برای تشخیص قطعی ضمیمه به تساوی `local_id`/`mainunit_id` تکیه کن

### قاعده

| شرط | نتیجه | کار بعدی |
|-----|--------|----------|
| `mainunit_id` خالی **یا** `local_id === mainunit_id` | **مستقل / اصلی** | پرسنل، UPRO، path کادر از **همین** organ |
| `local_id !== mainunit_id` | **ضمیمه** | organ اصلی را با `local_id = mainunit_id` بگیر؛ پرسنل و path اصلی را از **آنجا** بخوان |

### نکتهٔ مهم

- تساوی یا تفاوت **path** به‌تنهایی معیار تشخیص ضمیمه نیست؛ معیار رسمی organ-base همان مقایسهٔ `local_id` و `mainunit_id` است.
- وقتی ضمیمه تشخیص داده شد، برای کادر/پرسنل به `mainunit_id` برو — نه اینکه فقط path ضمیمه را نگه داری.

### مثال (seed کارورزی)

| | اصلی | ضمیمه |
|---|------|--------|
| نام | شهیدباهنر۱ | شهیدباهنر۱ — ضمیمه تست کارورزی |
| `local_id` | `12502310` | `9912502310` |
| `path` | `IR2O2O8OhO3w` | `IR2O2O8OhOanx` |
| `hrm.mainunit_id` | `12502310` | `12502310` |
| تشخیص | مستقل (`local_id === mainunit_id`) | ضمیمه → کادر از `12502310` |

فایل نمونه: `databases/assessment/03-internship/seed/internship-seed-annex-school-bahonar-test.sql`

### مرجع پیاده‌سازی

- `services/assessment/03-internship/src/lib/schoolCadreAnnexResolve.ts` — `resolveCadreSourceLocalId` / `readOrganHrmMainunitId`
- مصرف در کادر: `schoolCadreRoster.ts` (`resolveCadreOrganTarget`)

```typescript
// الگوی تصمیم
if (!mainunitId || mainunitId === loginLocalId) {
  // مستقل — کادر از همین local_id
} else {
  // ضمیمه — کادر از organ با local_id = mainunitId
}
```

---

## روش ۲ — Person-base (ابلاغ شخص / مدیر)

### منبع داده

ابلاغ‌های HRM (مفهومی: `hrm.eblaghform`؛ جدول رایج در پلتفرم: `hrm.bkfv14_eblaghformoalemnemone`).

جزئیات ستون‌ها: [hrm-eblagh-moalem-nemone.md](./hrm-eblagh-moalem-nemone.md)

روی ردیف ابلاغ معمولاً این‌ها مهم‌اند:

| فیلد | نقش |
|------|-----|
| شناسهٔ شخص HRM (مثلاً `empt1_employees_id` / لینک `pr_rand_id`) | هویت پرسنل |
| کد شغلی / پست (`orgt3_orgposition_code` و مشابه) | نقش ابلاغ (مثلاً مدیر) |
| `or_path` | path واحد محل **همین** ابلاغ |
| `or_main_path` | path واحد **اصلی** فرد |

### قاعده

| شرط | نتیجه | مدرسهٔ اصلی |
|-----|--------|-------------|
| `or_path === or_main_path` | **مستقل / اصلی** | همان `or_path` |
| `or_path !== or_main_path` | **ضمیمه** | `or_main_path` — کادر و واحد اصلی از این path |

### نکتهٔ مهم

- برای مدیر (و هر پرسنلی که از ابلاغ می‌آید): اگر ابلاغ روی مدرسهٔ ضمیمه باشد، `or_path` path ضمیمه است و `or_main_path` path مدرسهٔ اصلی.
- بعد از تشخیص ضمیمه، برای پرسنل/کادر به organ متناظر با `or_main_path` برو (نه فقط به path ابلاغ جاری).

### ارتباط با organ-base

هر دو روش باید به **همان واحد اصلی** برسند:

- organ-base: `mainunit_id` → `local_id` organ اصلی → `path` اصلی  
- person-base: `or_main_path` → همان path اصلی  

اگر یکی از دو منبع با دیگری ناسازگار بود، قبل از persist/نمایش کادر بررسی کن؛ حدس نزن.

---

## چک‌لیست پیاده‌سازی محصول

1. مشخص کن ورودی‌ات **organ لاگین** است یا **ردیف ابلاغ شخص**.
2. تشخیص kind: `independent` | `annex`.
3. اگر `annex` → resolve واحد اصلی (`mainunit_id` یا `or_main_path`).
4. UPRO / کادر / match مسیر HRM را از واحد اصلی بخوان.
5. در UI می‌توانی نام/نقش لاگین را روی واحد ضمیمه نگه داری؛ منبع دادهٔ پرسنل همان اصلی بماند.
6. اگر resolve اصلی شکست خورد → fail-closed (لیست خالی / خطا)؛ کادر را از ضمیمه پر نکن.

---

## آنچه این راهنما نیست

- جایگزین دیکشنری کامل ستون‌های ابلاغ معلم نمونه نیست — آن را در [hrm-eblagh-moalem-nemone.md](./hrm-eblagh-moalem-nemone.md) ببین.
- مجوز تغییر سرویس Base Entity بدون **Platform Touch** نمی‌دهد (`platform-readonly.mdc`).
