# پروپوزال: سیستم کامل قوانین دسترسی API با نقش و مسیر سازمانی

## ۱. خلاصه

سیستم فعلی قوانین دسترسی فقط بر اساس **نقش‌های ساده** (مثل `admin`, `entity-editor`) و **مقایسهٔ دقیق رشته** کار می‌کند. هدف این پروپوزال، طراحی سیستمی است که:

- **نقش** را با notation کامل (شامل package، app و اختیاری tag) پشتیبانی کند.
- **مسیر سازمان (organ path)** را در قوانین لحاظ کند و با **الگوهای wildcard** برای سلسله‌مراتب سازمان امکان تعریف دسترسی در سطوح مختلف را بدهد.

---

## ۲. Notation نقش‌ها

### ۲.۱ فرمت کلی

نقش کاربر به صورت **`role_spec@organ_path`** است؛ اختیاری می‌توان **`#tag`** اضافه کرد.

انواع معتبر:

| فرمت | مثال | توضیح |
|------|------|--------|
| `role@path` | `admin@IR2O2` | نقش ساده در یک مسیر سازمان |
| `role@app@path` | `app-manager@final@IR2O2` | نقش اپ در مسیر |
| `pack:role@path` | `final:app-manager@IR2O2` | نقش با package در مسیر |
| `pack:role@app@path` | `Fava:app-manager@Fava@IR2O2` | package + app + مسیر |
| با `#tag` | `pack:role@path#tag` | همان‌ها با برچسب اختیاری |

نمونه‌های واقعی (مطابق لیست شما):

- `apps.techsupport.role.stakeholderadmin@IR2O2`
- `apps.final.roles.final:app-manager@IR2O2`
- `apps.EXMlosj07z63gdPL3IM1.roles.final:sanjesh-expert@IR2O2O9O8`
- `teacher@IR2O2OqO2Oi`
- `apps.soha.roles@IR2O2`
- `admin` (بدون `@path` = همهٔ سازمان‌ها یا سطح سیستم)

### ۲.۲ ساختار نقش (سمت چپ @)

الگوهای نام نقش:

1. `roles.{RoleName}` — نقش ساده
2. `apps.{AppName}.roles.{RoleName}` — نقش در اپ
3. `packages.{PackPath}.{RoleName}` — نقش در پکیج
4. `apps.{AppName}.packages.{PackPath}.{RoleName}` — اپ + پکیج + نقش

در ذخیره و مقایسه، نقش به صورت **یک رشتهٔ واحد** (مثلاً `apps.soha.roles.developer` یا `final:app-manager`) نگه داشته می‌شود و در قانون دسترسی می‌توان از **الگوی نقش** (مثلاً با wildcard) استفاده کرد.

---

## ۳. مسیر سازمان (Organ Path)

### ۳.۱ ساختار مسیر

مسیر از **بخش‌ها (segments)** تشکیل شده؛ هر بخش به صورت `[A-Z]+[0-9a-z]+` است (مثلاً `IR2`, `O2`, `O3`, `PO1`).

تابع استخراج بخش‌ها:

```ts
function getPathV2Parts(path: string): string[] {
  if (!path) return [];
  return path.match(/[A-Z]+[0-9a-z]+/g) || [];
}
// مثال: getPathV2Parts("IR2O2O3O3PO1") → ["IR2", "O2", "O3", "O3", "PO1"]
```

- **سطح (level)**: اندیس در آرایه (۰ = ریشه، ۱ = سطح اول، …).
- **نوع بخش**: با حروف اول (مثلاً `O` = سازمان، `P` = واحد، `IR` = ریشهٔ شناسه).

### ۳.۲ الگوهای مسیر در قوانین (Wildcards)

در سیاست دسترسی، به‌جای فقط «مسیر دقیق»، باید این حالت‌ها پشتیبانی شوند:

| الگو | مثال | معنی |
|------|------|--------|
| مسیر کامل | `IR2O2O3O3PO1` | فقط همین مسیر دقیق |
| همهٔ زیرمجموعه‌ها | `IR2O2O3*` | خود گره + تمام نوادگان |
| زیرمجموعه با نوع مشخص | `IR2O2O3O3*` | نوادگان مستقیم با پیشوند `IR2O2O3O3` (مثلاً نوع O در سطح بعدی) |
| سطح مشخص | `IR2O2O(5)` | همهٔ مسیرهایی که سطح ۵ آن‌ها با این پیشوند برابر است (یعنی سطح ۰..۴ مطابق و سطح ۵ هر چیزی) |
| هر سطح (یک بخش) | `IR2O2*O*` | الگوی بخش‌به‌بخش (در صورت نیاز به طراحی دقیق‌تر) |

تعریف رسمی (پیشنهادی):

1. **بدون wildcard**: فقط مسیر دقیق (مثلاً `IR2O2O3O3PO1`).
2. **`*` در انتها**: مسیر به‌عنوان پیشوند؛ هر مسیری که با این شروع شود و هر تعداد بخش بعدی داشته باشد (مثلاً `IR2O2O3*`).
3. **`(n)` در انتها**: سطح‌نما؛ یعنی n بخش اول دقیق، و وجود سطح nام (مثلاً `IR2O2O(3)` = سه بخش اول دقیق، سطح ۳ باید وجود داشته باشد).
4. **بخش با `*`**: در آینده می‌توان یک بخش را `*` گذاشت تا «هر مقداری در این سطح» (مثلاً `IR2O2*O3`).

برای فاز اول پیشنهاد می‌شود حداقل **۱ و ۲** حتماً پیاده شوند؛ **۳** برای «دسترسی به همهٔ واحدهای سطح ۵» بسیار کاربردی است.

---

## ۴. مدل داده و قوانین دسترسی

### ۴.۱ وضعیت فعلی

- **`api_access_rules`**: `path_prefix`, `method`, `allowed_roles` (آرایهٔ JSON از رشته)، `is_public`.
- **مقایسه**: `userRoles.includes(allowedRole)` — فقط برابری دقیق رشته.

### ۴.۲ تغییر پیشنهادی (بدون شکست سازگاری)

- **`allowed_roles`** همچنان آرایهٔ رشته است، اما هر عنصر می‌تواند یکی از این باشد:
  - **نقش ساده** (مثل قبل): `admin`, `entity-editor` — بدون `@`؛ اگر کاربر آن نقش را داشته باشد (در هر مسیری) مجاز است.
  - **نقش با مسیر دقیق**: `apps.soha.roles@IR2O2` — کاربر باید دقیقاً این نقش در این مسیر را داشته باشد.
  - **نقش با الگوی مسیر**: `apps.soha.roles@IR2O2*` — کاربر باید این نقش را در مسیری داشته باشد که با `IR2O2` شروع شود (خود گره + زیرمجموعه‌ها).
  - **الگوی سطح**: `apps.soha.roles@IR2O2O(4)` — نقش در مسیری که حداقل ۴ بخش داشته باشد و ۴ بخش اولش برابر با `IR2O2O...` باشد (با تعریف دقیق سطح در spec نهایی).

بنابراین **هیچ migration جدول جدید لازم نیست**؛ فقط سمانتیک مقدار `allowed_roles` و الگوریتم تطبیق در گیت‌وی عوض می‌شود.

### ۴.۳ نقش‌های کاربر (سمت کاربر) — از session، بدون JWT

نقش‌های کاربر در گیت‌وی از **session** (ذخیره‌شده در Redis، همان session سرویس SSO) خوانده می‌شوند؛ **نیازی به JWT نیست**. auth middleware مقدار `req.user.roles` را از `req.session.user.roles` پر می‌کند.

کاربر از سرویس IAM/IdP مجموعه‌ای از **رشته‌های نقش** در session دارد (مثلاً از جدول `roles` + `user_roles`). هر عنصر به صورت **`role_spec@organ_path`** یا **`role_spec`** (بدون مسیر، مثل `admin`) است.

- اگر نقش فقط ساده باشد (مثلاً `admin`)، همان رفتار فعلی حفظ می‌شود.
- اگر نقش با مسیر در session ذخیره شود (مثلاً `apps.soha.roles@IR2O2O8`)، الگوریتم تطبیق هم نقش و هم مسیر را با قانون مقایسه می‌کند.

---

## ۵. الگوریتم تطبیق (Matching)

### ۵.۱ ورودی‌ها

- **قانون**: یک رکورد از `api_access_rules` با `allowed_roles: string[]`.
- **نقش‌های کاربر**: `userRoles: string[]` (هر کدوم مثلاً `role_spec@organ_path` یا `role_spec`).
- **مسیر سازمان درخواست (اختیاری)**: اگر درخواست API حاوی مسیر سازمان باشد (مثلاً از header یا JWT)، می‌توان محدودیت را به آن مسیر هم اعمال کرد (در فاز بعد).

### ۵.۲ تجزیهٔ رشتهٔ نقش/قانون

تابع پیشنهادی برای تجزیه:

```ts
interface ParsedRole {
  roleSpec: string;   // بخش قبل از @
  organPath: string | null;  // بخش بعد از @ (بدون #tag)
  tag: string | null; // بعد از #
}

function parseRoleNotation(entry: string): ParsedRole | null {
  if (!entry || typeof entry !== 'string') return null;
  const withoutTag = entry.split('#')[0].trim();
  const tag = entry.includes('#') ? entry.split('#')[1].trim() || null : null;
  const atIdx = withoutTag.indexOf('@');
  if (atIdx === -1) {
    return { roleSpec: withoutTag, organPath: null, tag };
  }
  return {
    roleSpec: withoutTag.slice(0, atIdx).trim(),
    organPath: withoutTag.slice(atIdx + 1).trim() || null,
    tag,
  };
}
```

- در قانون، `allowed_roles[i]` می‌تواند شامل wildcard در مسیر باشد (مثلاً `...@IR2O2*`).
- در کاربر، معمولاً مسیر دقیق است (مثلاً `...@IR2O2O8`).

### ۵.۳ تطبیق مسیر سازمان (Path Match)

تابع پیشنهادی:

```ts
function getPathV2Parts(path: string): string[] {
  if (!path) return [];
  return path.match(/[A-Z]+[0-9a-z]+/g) || [];
}

/** rulePath می‌تواند تمام یا با * یا با (n) تمام شود */
function organPathMatches(userPath: string | null, rulePath: string | null): boolean {
  if (rulePath == null || rulePath === '') return true; // قانون بدون مسیر = هر مسیری
  if (userPath == null || userPath === '') return false; // کاربر بدون مسیر؛ قانون با مسیر = عدم تطبیق

  const ruleParts = getPathV2Parts(rulePath);
  const userParts = getPathV2Parts(userPath);

  // الگوی سطح: IR2O2O(3)
  const levelMatch = rulePath.match(/^(.+?)\((\d+)\)$/);
  if (levelMatch) {
    const prefix = levelMatch[1];
    const level = parseInt(levelMatch[2], 10);
    const prefixParts = getPathV2Parts(prefix);
    if (userParts.length < level) return false;
    for (let i = 0; i < prefixParts.length; i++) {
      if (userParts[i] !== prefixParts[i]) return false;
    }
    return userParts.length >= level;
  }

  // الگوی * در انتها
  if (rulePath.endsWith('*')) {
    const prefix = rulePath.slice(0, -1);
    return userPath === prefix || userPath.startsWith(prefix);
  }

  // مسیر دقیق
  return userPath === rulePath;
}
```

(در محیط واقعی بهتر است مقایسهٔ «شروع با» بر اساس بخش‌ها باشد تا مثلاً `IR2O2` با `IR2O20` اشتباه نشود؛ می‌توان از `getPathV2Parts` و مقایسهٔ آرایه استفاده کرد.)

### ۵.۴ تطبیق نقش (Role Spec)

- اگر در قانون **فقط** `roleSpec` باشد (بدون `@`)، یعنی «این نقش در هر مسیر»؛ در این حالت کافی است `userRoleSpec === ruleRoleSpec` (یا در آینده پشتیبانی wildcard برای نقش).
- اگر در قانون `roleSpec@organPathPattern` باشد، باید هم `roleSpec` کاربر با قانون یکی باشد (یا الگو بخورد) و هم `organPathMatches(userOrganPath, ruleOrganPathPattern)` برقرار باشد.

### ۵.۵ الگوریتم نهایی (برای یک قانون)

```
برای هر allowed_role در قانون:
  parsedRule = parseRoleNotation(allowed_role)
  برای هر userRole در userRoles:
    parsedUser = parseRoleNotation(userRole)
    اگر roleSpec کاربر با roleSpec قانون مطابقت نداشت → ادامه
    اگر organPathMatches(parsedUser.organPath, parsedRule.organPath) → بازگشت «مجاز»
بازگشت «غیرمجاز»
```

با این طرح، قوانین فعلی (مثل `allowed_roles: ["admin"]`) بدون تغییر داده همان‌طور کار می‌کنند: کاربر با نقش `admin` تطبیق می‌کند چون قانون بدون مسیر است و نقش ساده است.

---

## ۶. سمانتیک مسیر سازمان در درخواست (فاز ۴ — پیاده‌سازی شده)

نقش‌های کاربر از **session** می‌آیند (بدون JWT). مسیر سازمان **درخواست** از هدر HTTP خوانده می‌شود:

- نام هدر پیش‌فرض: `X-Organ-Path` (قابل تغییر با env متغیر `REQUEST_ORGAN_PATH_HEADER`).
- در گیت‌وی مسیر سازمان درخواست از این هدر استخراج می‌شود.
- در تطبیق، اگر هدر ارسال شده باشد، مسیر درخواست باید **زیرمجموعهٔ مسیر نقش کاربر** (نقشی که با قانون تطبیق کرده) باشد؛ در غیر این صورت دسترسی رد می‌شود.
- اگر هدر ارسال نشود، فقط تطبیق نقش (و مسیر نقش در قانون) کافی است؛ محدودیت اضافه‌ای اعمال نمی‌شود.

---

## ۷. رابط کاربری (UI) – صفحهٔ قوانین دسترسی

- **لیست قوانین**: نمایش `path_prefix`, `method`, `allowed_roles`, `is_public` (مثل الان).
- **ویرایش/افزودن قانون**:
  - فیلد «نقش‌های مجاز»: چندمقداری (multi-select یا tag input) با امکان وارد کردن دستی رشتهٔ کامل نقش (مثلاً `apps.soha.roles@IR2O2*`).
  - راهنما/پیشنهاد برای notation نقش و الگوهای مسیر (مسیر کامل، `*`, `(n)`) تا ادمین بتواند بدون خطا قانون بنویسد.
- **نمایش نقش‌های موجود**: اگر نقش‌ها از جدول `roles` می‌آیند، نمایش نام آن‌ها؛ اگر نام نقش از نوع `role_spec@organ_path` است، نمایش همان در لیست/انتخاب.
- **اعتبارسنجی**: در فرانت یا بکند، اعتبارسنجی فرمت (مثلاً عدم استفادهٔ نامعتبر از `*` و `(n)` در مسیر).

---

## ۸. API سرویس IAM

- **GET/POST/PATCH rules**: بدون تغییر ساختار؛ `allowed_roles` همان آرایهٔ رشته است، فقط مقدارها می‌توانند شامل `@path` و الگوی مسیر باشند.
- در صورت نیاز: **GET endpoint برای پیشنهاد/اعتبارسنجی نقش و مسیر** (مثلاً `GET /rules/validate-role?q=apps.soha@IR2*`) برای استفاده در UI.

---

## ۹. گیت‌وی (Gateway)

- **خواندن قانون**: بدون تغییر؛ همان `getRuleForPath(fullPath, method)` و استفاده از `allowed_roles`.
- **تطبیق دسترسی**: به‌جای `userRoles.includes(allowedRole)`، استفاده از الگوریتم بالا (تجزیه نقش + تطبیق مسیر با `organPathMatches`).
- **کش**: در صورت کش کردن قوانین، فقط منطق تطبیق عوض می‌شود؛ ساختار کش همان باشد.
- **نقش‌های کاربر**: از **session** کاربر می‌آیند (نیازی به JWT نیست). auth middleware مقدار `req.user.roles` را از session پر می‌کند (آرایهٔ رشته با فرمت `role_spec@organ_path` یا نقش ساده).
- **مسیر سازمان درخواست (فاز ۴)**: در صورت ارسال هدر `X-Organ-Path` (یا مقدار env `REQUEST_ORGAN_PATH_HEADER`)، مسیر درخواست باید زیرمجموعهٔ مسیر نقش کاربری باشد که با قانون تطبیق کرده است.

---

## ۱۰. خلاصهٔ فازهای پیاده‌سازی

| فاز | محتوا |
|-----|--------|
| **۱** | تعریف و پیاده‌سازی توابع `getPathV2Parts`, `parseRoleNotation`, `organPathMatches` (با پشتیبانی مسیر دقیق و `*`) و یکپارچه‌سازی در گیت‌وی به‌جای مقایسهٔ سادهٔ رشته. |
| **۲** | پشتیبانی الگوی سطح `(n)` در `organPathMatches` و به‌روزرسانی مستندات. |
| **۳** | به‌روزرسانی UI قوانین: راهنما، اعتبارسنجی و امکان وارد کردن نقش با مسیر و wildcard. |
| **۴** | استفاده از مسیر سازمان درخواست (از **header**، مثلاً `X-Organ-Path`) در تطبیق؛ نقش‌ها از session هستند (بدون JWT). |

---

## ۱۱. جمع‌بندی

- **نقش**: notation به صورت `role_spec@organ_path` و اختیاری `#tag`؛ در قوانین همان فیلد `allowed_roles` با مقدارهای جدید (شامل الگوی مسیر با `*` و `(n)`).
- **مسیر سازمان**: یکسان با تابع `getPathV2Parts`؛ الگوها شامل مسیر کامل، `*` برای زیرمجموعه‌ها و `(n)` برای سطح.
- **سازگاری**: قوانین و نقش‌های فعلی بدون تغییر داده همچنان معتبر می‌مانند.
- **منبع نقش**: نقش‌ها از session کاربر در گیت‌وی خوانده می‌شوند؛ نیازی به JWT نیست. مسیر سازمان درخواست از هدر (مثلاً `X-Organ-Path`) اختیاری است.

با این طرح می‌توان در سازمان دسترسی را در سطوح مختلف (یک گره، همهٔ زیرمجموعه‌ها، یا سطح مشخص) با همان جدول و API فعلی تعریف کرد.

---

## ۱۲. وضعیت پیاده‌سازی

| فاز | وضعیت | محل پیاده‌سازی |
|-----|--------|-----------------|
| **۱** | انجام شده | `apps/gateway/src/lib/roleNotation.ts` — توابع `getPathV2Parts`, `parseRoleNotation`, `organPathMatches`, `userRolesMatchAllowedRoles`؛ یکپارچه‌سازی در `accessRules.ts` و `accessControl.ts` |
| **۲** | انجام شده | الگوی سطح `(n)` در همان `organPathMatches` |
| **۳** | انجام شده | IAM: `services/general/00-iam/src/lib/roleNotation.ts` (اعتبارسنجی)، `routes/rules.ts` (اعتبارسنجی در create/update + `GET /rules/validate-role`)؛ فرانت: `RulesPage.tsx` (Autocomplete آزاد برای نقش‌ها + راهنمای فرمت)، `api/client.ts` (متد `validateRole`) |
| **۴** | انجام شده | گیت‌وی: خواندن مسیر سازمان از هدر `X-Organ-Path` (قابل تنظیم با `REQUEST_ORGAN_PATH_HEADER`)؛ `isRequestOrganPathUnderRolePath` و `userRolesMatchAllowedRolesWithRequestPath` در `roleNotation.ts`؛ تطبیق در `userHasAccessToRule(..., requestOrganPath)`. نقش‌ها از session (بدون JWT). |

---

## ۱۳. مرحله‌های بعدی پیشنهادی

| اولویت | مرحله | توضیح |
|--------|--------|--------|
| **۱** | **انتقال هدر X-Organ-Path به سرویس پشت‌سر** | در پروکسی گیت‌وی، در صورت وجود هدر `X-Organ-Path` در درخواست، آن را به درخواست ارسالی به سرویس مقصد هم اضافه کنید تا بک‌اند بتواند برای محدود کردن دامنهٔ داده (data scoping) از همان مسیر سازمان استفاده کند. |
| **۲** | **تست واحد (Unit Test)** | نوشتن تست برای `roleNotation.ts` (مثلاً `getPathV2Parts`, `parseRoleNotation`, `organPathMatches`, `isRequestOrganPathUnderRolePath`, `userRolesMatchAllowedRolesWithRequestPath`) و سناریوهای تطبیق قانون در گیت‌وی. |
| **۳** | **کش قوانین دسترسی** | در صورت نیاز به کاهش بار دیتابیس، کش کردن نتیجهٔ `getRuleForPath` یا لیست قوانین با TTL و invalidation هنگام تغییر قوانین از IAM. |
| **۴** | **مستندسازی برای مصرف‌کنندهٔ API** | توضیح برای فرانت/کلاینت که در صورت نیاز به محدودیت بر اساس سازمان، هدر `X-Organ-Path` را با مسیر سازمان (مثلاً `IR2O2O8`) ارسال کنند. |
| **۵** | **لاگ/دیباگ رد دسترسی** | در صورت 403، لاگ کردن دلیل (بدون قانون / عدم تطبیق نقش / عدم تطبیق مسیر سازمان) برای عیب‌یابی و ممیزی. |
