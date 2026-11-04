# راهنمای `@integrated-systems/shared-ui` و دسترسی سطح کامپوننت (IAM)

این سند برای **فرانت‌های جدید** و **بازنویسی فرانت‌های موجود** است تا:

1. از **کامپوننت‌های یکپارچه** (`shared-ui`) به‌جای تکرار MUI پراکنده استفاده شود.
2. **گیت دسترسی IAM** روی دکمه‌ها، جدول، دیالوگ و فیلترها با قرارداد یکسان (`componentAccess`) اعمال شود.
3. نام‌های فنی UI با **ایمپورت بخش‌ها از Entity-Core** (`meta.components[].name`) و **رکوردهای IAM** (`path_full` با fragment) هم‌خوان بماند.

---

## ۱. دو لایهٔ دسترسی در Shell

| لایه | معنی در کد | تابع کمکی |
|------|------------|-----------|
| **بخش (صفحه/منو)** | کاربر رکوردی در `visible-sections` دارد که **پایهٔ مسیر SPA** را پوشش می‌دهد، بدون `#fragment`. | `hasSectionAccess(spaPath)` |
| **کامپوننت (زیربخش)** | همان پایهٔ مسیر + **fragment** با نام فنی یکسان در IAM. | `hasComponentAccess(routePath, componentName)` |

منطق در `packages/shared-ui/src/AuthGuard.tsx`:

- `hasSectionAccess`: تطبیق `path_full` بدون `#` با مسیر نرمال‌شدهٔ SPA (با `APP_BASENAME`).
- `hasComponentAccess`: علاوه بر پایهٔ مسیر، **بخش hash** باید با نام فنی کامپوننت یکی باشد (پس از نرمال‌سازی).

اگر `AuthGuard` با `disableSectionsFilter` باشد، هر دو معمولاً `true` برمی‌گردانند (محیط توسعه).

---

## ۲. قرارداد `path_full` در IAM

برای یک **دکمه یا ناحیهٔ قابل گیت**:

- **پایه:** مسیر نسبی SPA داخل همان میکروفرانت، مثلاً `/rules` یا `/role-build-settings/apps` (بدون hash شِل؛ basename در AuthGuard لحاظ می‌شود).
- **Fragment:** `#نام-فنی` — همان چیزی که در Entity-Core در `meta.components[].name` برای آن UI ثبت شده است.

مثال مفهومی: `/role-build-settings/apps#delete-item` یعنی «دسترسی به دکمهٔ حذف در صفحهٔ اپ‌ها».

نام فنی در کد باید **دقیقاً** با ایمپورت IAM هم‌نام باشد. در `AuthGuard` نام فنی با `trim` و تبدیل `/` و فاصله‌ها به `-` نرمال می‌شود.

---

## ۳. پکیج `@integrated-systems/shared-ui`

- **همیشه ترجیح:** برای دکمه، دیالوگ، هشدار، جدول، صفحه‌بندی، فیلد متنی ساده، `IconButton` و غیره از exportهای این پکیج استفاده کنید.
- **MUI خام** فقط وقتی که در `shared-ui` معادل مناسب نیست: مثلاً `Autocomplete`، `Tabs`/`Tab`، `Select` پیچیده، `Chip`، یا فیلدهایی که باید `...params` از Autocomplete بگیرند — در آن صورت از `@mui/material` با ظاهر هم‌خوان تم.

`Typography` و `Box` در `shared-ui` از MUI re-export می‌شوند؛ برای **گیت IAM** روی کنترل‌ها از کامپوننت‌هایی استفاده کنید که `componentAccess` دارند (مثل `Button`، `TextField`، `Dialog` سفارشی).

---

## ۴. نوع `ComponentAccessSpec`

```ts
type ComponentAccessSpec = {
  routePath: string;      // مثلاً '/rules'
  componentName: string;  // مثلاً 'delete-item'
};
```

در UI به صورت:

```tsx
componentAccess={{ routePath: '/rules', componentName: 'delete-item' }}
```

به جای تایپ رشته‌های خام (پیشنهادی برای جلوگیری از typo)، بهتر است از helperی استفاده کنید که مقدارها را از کانفیگ مرکزی پیدا می‌کند (مثل `getComponentAccessObject`):

```ts
const access = (componentName: string) =>
  getComponentAccessObject('/rules', '/', componentName);
```

---

## ۵. کامپوننت‌های دارای `componentAccess`

این‌ها در `shared-ui` با `useComponentAccessAllowed` پیاده شده‌اند؛ در صورت نبود مجوز، پیش‌فرض **مخفی** (`hide`):

| کامپوننت | یادداشت |
|----------|---------|
| `Button` | `variant`: `primary` \| `secondary` \| `danger` — نه `contained`/`outlined` مستقیم MUI |
| `IconButton` | |
| `TextField` | |
| `Dialog` | اگر مجاز نباشد، با `mergedOpen` عملاً باز نمی‌شود |
| `DataGrid` | کل جدول + ستون اکشن‌ها |
| `TablePagination` | |
| `Checkbox` | در صورت وجود در export |

`componentAccessDenied`: `'hide' | 'disable'` — پیش‌فرض `hide`.

---

## ۶. `RequireComponentAccess`

برای بلوک‌های بزرگ (مثلاً کل یک تب یا یک فرم):

```tsx
<RequireComponentAccess
  componentAccess={{
    routePath: '/person-profile-assign/direct',
    componentName: 'assign-direct',
  }}
>
  {children}
</RequireComponentAccess>
```

- اگر مجاز نباشد، `fallback` (پیش‌فرض `null`) رندر می‌شود.
- می‌توان همزمان با `componentAccess` روی کنترل‌های داخلی استفاده کرد؛ برای جلوگیری از تکرار منطق، معمولاً یا wrapper **یا** گیت روی هر کنترل — بسته به دانه‌بندی نقش در IAM.

---

## ۷. هوک‌ها

- **`useCanAccessComponent(routePath, componentName)`** — boolean برای شرط در کد.
- **`useComponentAccessAllowed(componentAccess)`** — برای کامپوننت‌های سفارشی که می‌خواهید منطق hide/disable را تکرار نکنید.

---

## ۸. فایل پیکربندی در هر میکروفرانت (الگوی IAM MF)

در هر فرانتِ جدید، یک کانفیگ مرکزی از نوع `PageTabsConfig[]` تعریف کنید تا هم «منو/روت» ساخته شود و هم نام‌های فنی کامپوننت‌ها برای `componentAccess` از یک منبع واحد بیاید.

مثال در `frontends/general/00-mf-iam`:

- `config/pagesRoutesComponents.ts` — خروجیِ `PAGES_ROUTES_COMPONENTS` (از نوع `PageTabsConfig[]`).
  - هر آیتمِ صفحه: `path_pattern` (مثلاً `/rules`) و یک لیست `routes`.
  - هر route: `path` (مثلاً `/` یا `'/apps'`) و در صورت داشتن گیت کامپوننت‌ها، `meta.components[]` با فیلد `name` (هم‌نام با `meta.components[].name` در Entity-Core).
- `utils/getComponentAccessObject.ts` — helper برای ساخت `componentAccess` از روی همین کانفیگ:
  - ورودی: `pagePath` (مثل `/rules`)، `routePath` (مثل `/`) و `componentName` (مثل `delete-item`)
  - خروجی: `{ routePath: `${page.path_pattern}${route.path}`, componentName }`

نتیجهٔ مهم: همان کانفیگ مرکزی، باید «منبع حقیقت» برای نام‌های فنی UI و مسیرهای SPA داخل فرانت باشد؛ تا هم در `AuthGuard`/`PageTabsRoutes` و هم در گیت ریزکامپوننت‌ها دقیقاً یک قرارداد استفاده شود.

### اتصال کانفیگ به منو و روت

1. همان `PAGES_ROUTES_COMPONENTS` را (پس از اضافه کردن `icon` و `element`) به `AuthGuard` و `PageTabsRoutes` پاس بدهید.
2. معمولاً یک `routeElementsRegistry` می‌سازید که کلیدش دقیقاً از ترکیب مسیرها ساخته می‌شود: `${page.path_pattern}${route.path}` (در `mf-iam` با حذف اسلش‌های انتهایی، ایندکس می‌شود).
3. در `AuthGuard` فیلتر منو بر اساس `visible-sections` انجام می‌شود:
   - برای آیتم‌هایی که `route.tabView === true` دارند، دسترسی با مسیر کامل همان tab یعنی `${item.path_pattern}${route.path}` چک می‌شود.
   - برای آیتم‌های بدون `tabView`، دسترسی با خود `item.path_pattern` بررسی می‌شود.

برای میکروفرانت جدید همین الگو را تکرار کنید تا نام‌ها یک مرکز داشته باشند و با seed ایمپورت Entity-Core قابل تطبیق باشند.

### نام‌های CRUD رایج

در چند صفحه از این نقشه استفاده می‌شود (به صورت قراردادی، نه اجباری):

| کلید TypeScript | نام فنی IAM |
|-----------------|-------------|
| `jsonExport` | `export-json` |
| `jsonImport` | `import-json` |
| `addForm` | `add-form` |
| `editForm` | `edit-form` |
| `deleteItem` | `delete-item` |

لیست‌ها معمولاً `*-list` (مثلاً `rules-list`, `organ-paths-list`).

---

## ۹. دیالوگ افزودن در مقابل ویرایش

```tsx
<Dialog
  open={dialogOpen}
  componentAccess={{
    routePath: SOME_ROUTE,
    componentName: editing ? COMPONENTS.editForm : COMPONENTS.addForm,
  }}
  ...
/>
```

دیالوگ **حذف** همیشه `deleteItem`.

---

## ۱۰. `Alert` در shared-ui

`Alert` سفارشی `sx` به‌عنوان prop تایپ‌شده ندارد؛ برای فاصله از **`className`** (مثلاً `mb-2`) یا wrapper `Box` استفاده کنید.

---

## ۱۱. هم‌راستایی با Entity-Core

- هر **بخش قابل گیت** باید در متای فرانت در Entity-Core با `components: [{ name: '...' }, ...]` تعریف شود.
- نام `name` همان `componentName` در فرانت است.
- `FrontendInspector` / مستندات shared-ui به این قرارداد ارجاع می‌دهند.

---

## ۱۲. چک‌لیست: فرانت جدید

1. وابستگی به `@integrated-systems/shared-ui` و قرارگیری زیر `AuthGuard` (یا معادل با `useAuth`).
2. تعریف کانفیگ مرکزی `pagesRoutesComponents.ts` (نوع `PageTabsConfig[]`) شامل:
   - `path_pattern` برای هر بخشِ قابل‌گیت (منبع اصلی SPA path)
   - `routes` و `tabView` برای تب‌ها/زیرصفحه‌ها
   - `meta.components[].name` برای نام‌های فنی کامپوننت‌ها (هم‌نام با Entity-Core)
3. در `App.tsx`:
   - `navItems` را از روی همین کانفیگ بسازید و به `AuthGuard` بدهید
   - `PageTabsRoutes` را با همان `PageTabsConfig[]` رندر کنید (برای ساخت منو/روت)
4. ساخت/استفاده از helperی مثل `getComponentAccessObject` برای اینکه `componentAccess` را از روی کانفیگ مرکزی تولید کنید (نه تایپ رشته‌های خام).
5. جایگزینی دکمه/دیالوگ/جدول MUI با shared-ui جایی که ممکن است.
6. اتصال `componentAccess` به اکسپورت/ایمپورت/لیست/فرم/حذف مطابق نقش IAM.
7. ثبت کامپوننت‌ها در Entity-Core و تست با نقش محدود.
8. بدون `componentAccess` روی المان حساس، کاربر نقش محدود هنوز API را ممکن است صدا بزند — گیت UI جلوی اشتباه کاربر را می‌گیرد؛ **اعتبارسنجی سمت سرور** جداگانه الزامی است.

---

## ۱۳. چک‌لیست: اصلاح فرانت موجود

1. صفحه را باز کنید؛ لیست کنید: toolbar، جستجو، جدول، صفحه‌بندی، دیالوگ‌ها، اکشن ردیف.
2. برای هر ناحیه، تصمیم بگیرید نام فنی IAM چیست (یا از `CRUD_COMPONENTS` و الگوی `*-list` استفاده کنید).
3. `meta.components[].name` و مسیرهای SPA را به `pagesRoutesComponents.ts` اضافه/هماهنگ کنید (عدم تکرار رشتهٔ خام و جلوگیری از typo).
4. importها را از MUI به `shared-ui` منتقل کنید (حفظ MUI فقط برای موارد لازم).
5. `componentAccess` را به کنترل‌ها بدهید (ترجیحاً خروجی helper از روی کانفیگ).
6. دیالوگ حذف را به `delete-item` ببندید.
7. در صورت نیاز، `RequireComponentAccess` برای کل تب/زیرصفحه.
8. تست دستی با کاربر بدون مجوز fragment.

---

## ۱۴. ارجاعات

- پیاده‌سازی گیت: [`packages/shared-ui/src/AuthGuard.tsx`](../../packages/shared-ui/src/AuthGuard.tsx)، [`packages/shared-ui/src/routeAccess.tsx`](../../packages/shared-ui/src/routeAccess.tsx)
- نمونهٔ متمرکز (کانفیگ منو/روت + نام‌های کامپوننت): [`frontends/general/00-mf-iam/src/config/pagesRoutesComponents.ts`](../../frontends/general/00-mf-iam/src/config/pagesRoutesComponents.ts)
- نمونهٔ helper برای ساخت `componentAccess`: [`frontends/general/00-mf-iam/src/utils/getComponentAccessObject.ts`](../../frontends/general/00-mf-iam/src/utils/getComponentAccessObject.ts)
- راهنمای طراحی کلی UI: [`docs/ai-guidelines/ui-desing-system.md`](ui-desing-system.md)
- اصول UI پروژه: [`docs/UI-PRINCIPLES.md`](../UI-PRINCIPLES.md)
- میکروفرانت‌ها: [`docs/frontends/README.md`](../frontends/README.md)

---

## ۱۵. نمونهٔ کوتاه (خلاصه)

```tsx
import { Box, Button, DataGrid, Dialog, DialogTitle, DialogContent, DialogActions } from '@integrated-systems/shared-ui';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/rules', '/', componentName);

// دکمه
<Button variant="primary" onClick={openCreate} componentAccess={access('add-form')}>افزودن</Button>

// جدول
<DataGrid data={rows} columns={cols} keyExtractor={(r) => r.id} componentAccess={access('rules-list')} />

// دیالوگ
<Dialog open={open} componentAccess={access(editing ? 'edit-form' : 'add-form')}>...</Dialog>
```

این سند باید همراه با به‌روزرسانی‌های IAM/Entity-Core نگه داشته شود؛ در صورت افزودن نام فنی جدید، هم فایل پیکربندی فرانت و هم ایمپورت متای فرانت را به‌روز کنید.
