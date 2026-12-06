# Yellow Zone — سوئیچ `shared-ui` و Spec Kernel Exec (:3016)

هنگام انتقال `05-mf-kms` به ریپوی اصلی IS (یا `reference/is-campaign`)، stand-inهای محلی باید حذف و به پکیج‌های پلتفرم وصل شوند.

## ۱. فایل‌های stand-in فعلی (حذف پس از سوئیچ)

| فایل محلی | جایگزین پلتفرم |
|---|---|
| `frontends/assessment/05-mf-kms/src/shared-ui/DynamicFormRenderer.tsx` | `@integrated-systems/shared-ui` یا `@integrated-systems/shared-ui-base` → `DynamicFormRenderer` / `DynamicFormWithSubmit` |
| `frontends/assessment/05-mf-kms/src/shared-ui/SpecPresentationView.tsx` | همان پکیج → `SpecPresentationView` |
| `frontends/assessment/05-mf-kms/src/shared-ui/RequireComponentAccess.tsx` | همان پکیج → `RequireComponentAccess` + الگوی `componentAccess` |
| `frontends/assessment/05-mf-kms/src/shared-ui/StateViews.tsx` | اختیاری نگه دارید یا به `Alert`/`Skeleton` shared-ui نگاشت کنید |

## ۲. ایمپورت‌هایی که باید عوض شوند

در این صفحات، ایمپورت از `../shared-ui/...` را به پکیج workspace تغییر دهید:

- `src/pages/AuthorKartablPage.tsx`
- `src/pages/ExpertInboxPage.tsx`
- `src/pages/SearchPage.tsx`
- `src/pages/SettingsPage.tsx`
- `src/pages/TrainingPage.tsx`
- `src/pages/LifecyclePage.tsx`
- `src/pages/ReportsPage.tsx` (`SpecPresentationView`)
- `src/pages/BranchesPage.tsx` (`RequireComponentAccess`)

مثال:

```ts
// قبل
import { DynamicFormRenderer } from "../shared-ui/DynamicFormRenderer";

// بعد (ریپوی IS)
import { DynamicFormRenderer, DynamicFormWithSubmit } from "@integrated-systems/shared-ui";
```

در `package.json` MF وابستگی workspace اضافه شود:

```json
"@integrated-systems/shared-ui": "file:../../../packages/shared-ui"
```

(یا `shared-ui-base` اگر در آن مونوریپو همان نام باشد.)

## ۳. Spec Kernel Exec (`:3016`)

برای رندر فرم/پرزنتیشن از اسپک‌های زنده (نه JSON کپی‌شده در MF):

1. سرویس `Spec Kernel Exec` روی `http://127.0.0.1:3016` باید در دسترس باشد.
2. در MF، هوک/کلاینت بارگذاری اسپک را به مسیرهایی شبیه زیر وصل کنید:
   - `GET /api/v1/spec-kernel-exec/...` از طریق Gateway `:4000` (نه تماس مستقیم به ۳۰۱۶ از مرورگر، مگر پروکسی Gateway)
3. `form-specs` و `presentation-specs` منبع حقیقت: `specs/medu-apps/education/kms/runtime/`
4. پس از سوئیچ، صفحات به‌جای `FormSpec` هاردکد، `formKey` (مثلاً `kms.f01.submit.form.v1`) را از Spec Kernel بگیرند.

Env پیشنهادی MF (`.env.example`):

```env
VITE_API_BASE_URL=http://127.0.0.1:4000
# Specها فقط از Gateway؛ Kernel پشت Gateway روی :3016 است
```

## ۴. چک‌لیست PR پلتفرم

- [ ] workspace root `package.json` شامل `05-mf-kms` و `packages/shared-ui*`
- [ ] حذف پوشهٔ `src/shared-ui/` پس از سبز شدن build
- [ ] `componentAccess` روی کنترل‌های حساس حفظ شود (`iamPageComponents.ts`)
- [ ] هیچ تماس مستقیمی از مرورگر به `:3016` یا `:3024` نماند — فقط Gateway `:4000`

Branch پیشنهادی: `platform/add-kms-shared-ui-switch`
