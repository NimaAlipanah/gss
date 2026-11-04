import type {
  PageTabsConfig,
  FormSpecContainer,
  FormSpecDefinition,
  FrontendSpec,
  ProductRoleTitleEntry
} from '@integrated-systems/shared-ui-base';
export type RuntimeFormSpec = FormSpecDefinition | FormSpecContainer;

/** یک بلوک `service` / `submitService` (تک آیتم). */
export type SpecServiceRefSingle = {
    name?: string;
    controller?: string;
    action?: string;
    method?: string;
    api?: string;
    query?: Record<string, string> | Array<{ name: string; value: string }>;
    requiredParamKeys?: string[];
    responsePipe?: unknown;
    responsePipes?: unknown[];
    pipe?: string;
};

/** تک آبجکت یا آرایه برای invoke-spec batch. */
export type SpecServiceRefOrMany = SpecServiceRefSingle | SpecServiceRefSingle[];


export type SpecComponent = {
  id?: string;
  name: string;
  kind: string;
  label?: string;
  sort_order?: number;
  /**
   * فرم: `dialog` = دیالوگ؛ با `dialog.openVia` مشخص می‌شود از دکمهٔ افزودن است یا از جدول.
   * اکشن: `route` = رفتن به مسیر SPA نسبت به همان صفحه (`route.path` + `route.params`).
   */
  presentation?: 'inline' | 'dialog' | 'route';
  /** وقتی `presentation` === `route`: مسیر نسبت به `pagePath` (مثل `/:slug`) و نام روت هدف اختیاری */
  route?: {
    path: string;
    name?: string;
    /** نگاشت `:param` در مسیر → accessorKey سطر (مثلاً `{ "slug": "frontend_slug" }`) */
    params?: Record<string, string>;
    /** `app` = مسیر از ریشهٔ SPA (مثلاً `/wizard/:instanceId`)؛ پیش‌فرض: نسبت به صفحه */
    scope?: 'page' | 'app';
  };
  dialog?: {
    triggerLabel?: string;
    title?: string;
    maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | false;
    fullWidth?: boolean;
    /** `button` = دکمه (ایجاد)، `row` = فقط بازشدن از آیکون ویرایش روی جدول مرتبط */
    openVia?: 'button' | 'row';
    /**
     * تراز دکمهٔ باز کردن دیالوگ (فرم ایجاد) در عرض والد.
     * `left` / `right` = چپ/راستِ دیداری صفحه (با RTL سازگار).
     */
    triggerAlign?: 'left' | 'right' | 'center';
    /**
     * ظاهر دکمهٔ باز کردن دیالوگ (shared-ui): `primary` = آکسان، `secondary` = حاشیه‌دار (مثل دکمهٔ اکسپورت JSON).
     * پیش‌فرض: primary (مثلاً «افزودن»).
     */
    triggerVariant?: 'primary' | 'secondary' | 'danger';
    /**
     * اندازهٔ دکمهٔ باز کردن دیالوگ (MUI).
     * اگر ست نشود: با `secondary` → `small`، در غیر این صورت `medium`.
     */
    triggerButtonSize?: 'small' | 'medium' | 'large';
    /** لایگچر snake_case برای دکمهٔ باز کردن دیالوگ (`muiMaterialIcon`)；پیش‌فرض: `add` */
    triggerIcon?: string;
  };
  dataSource?: { endpoint?: string } | null;
  /**
   * ارجاع به سرویس در import (برای datasource زندهٔ spec-runtime و بک‌اند IAM).
   * برای GET لیست: `query` به‌صورت object (کلید پارامتر → کلید منبع) یا آرایهٔ canonical `{ name, value }`.
   * می‌تواند تک آبجکت یا آرایه باشد (invoke-spec batch).
   */
  service?: SpecServiceRefOrMany | null;
  /** GET زنده برای پر کردن initialValues فرم inline (submit همچنان از `service` POST) */
  loadService?: SpecServiceRefOrMany | null;
  /** روی `kind: table`: ستون‌های DataGrid؛ `accessorKey: "_row"` = شمارهٔ ردیف (۱-based) */
  columns?: Array<{
    id?: string;
    label: string;
    accessorKey: string;
    bold?: boolean;
    /**
     * نمایش مقدار سلول:
     * تاریخ ISO: `shamsi_date` | `shamsi_datetime`
     * بولین: `boolean_active` (فعال/غیرفعال)، `boolean_yes_no` (بله/خیر)، `boolean_icon` (آیکن)
     */
    cellFormat?:
      | 'shamsi_date'
      | 'shamsi_date_long'
      | 'shamsi_datetime'
      | 'boolean_active'
      | 'boolean_yes_no'
      | 'boolean_icon'
      | 'tags_chips'
      | 'stacked_text'
      | 'status_badge'
      | 'address_link';
    /** برای `stacked_text`: کلید متن فرعی (مثلاً کد ملی زیر نام) */
    secondaryAccessorKey?: string;
    /** برای `status_badge`: نگاشت کد وضعیت → برچسب فارسی */
    statusLabels?: Record<string, string>;
    /** برای `status_badge`: نگاشت کد وضعیت → tone رنگ (gray|blue|green|…) */
    statusTones?: Record<string, string>;
    /** برای `boolean_*`: برچسب سفارشی به‌جای پیش‌فرض */
    cellFormatLabels?: { trueLabel?: string; falseLabel?: string };
  }>;
  /** روی `kind: table`: اکشن‌های هر سطر؛ `id` هدف؛ `icon` لایگچر snake_case (`muiMaterialIcon`) */
  actions?: Array<{ id: string; icon?: string; label?: string; hideWhenStatusNotDraft?: boolean }>;
  /** روی `kind: table`: پنهان کردن عنوان تکراری بالای جدول */
  hideLabel?: boolean;
  /**
   * دیالوگ تأیید قبل از اجرای اکشن (مثلاً حذف).
   * روی `kind: action_button` وقتی از جدول فراخوانی می‌شود، رانتایم ابتدا این متن را نشان می‌دهد.
   */
  confirm?: {
    title?: string;
    message?: string;
    confirmText?: string;
    cancelText?: string;
    /** لایگچر snake_case برای دکمهٔ تأیید؛ مثل `delete` (قرارداد `muiMaterialIcon`) */
    confirmIcon?: string;
    /**
     * ظاهر دکمهٔ تأیید: نام‌های MUI (`contained` / `outlined`) یا نام‌های shared-ui (`primary` / `secondary` / `danger`).
     */
    confirmVariant?: string;
  } | null;
  /** روی `kind: table`: صفحه‌بندی در اسپک import (`active` + `options`) */
  pagination?: { active?: boolean; options?: number[] } | null;
  /** روی `kind: table`: نوار جستجو در اسپک import */
  searchbar?: {
    active?: boolean;
    type?: 'simple' | 'advanced' | 'complex_search';
    toggleable?: boolean;
    toggleLabel?: string;
    /** لایگچر snake_case دکمهٔ بازشو؛ قرارداد `muiMaterialIcon` */
    toggleIcon?: string;
    placeholder?: string;
    fields?: Array<{
      id?: string;
      label: string;
      accessorKey: string;
      type?: 'text' | 'number' | 'date' | 'datetime' | 'select';
      operator?: 'eq' | 'gte' | 'lte' | 'gt' | 'lt';
      /** برای جستجوی چندستونه (نام، کد ملی، …) */
      searchKeys?: string[];
      options?: Array<{ value: string; label: string }>;
    }>;
    /** `card`: کارت فیلتر ۴ ستونه مثل ParentCaseList */
    layout?: 'default' | 'card';
  } | null;
  /** روی `kind: table`: نوار عملیات گروهی — زیر فیلترها و بالای جدول */
  batchToolbar?: {
    hint?: string;
    hintSelected?: string;
    icon?: string;
    actions?: Array<{
      id: string;
      label: string;
      variant?: 'primary' | 'secondary' | 'danger';
    }>;
  } | null;
  /** روی `kind: table`: انتخاب چندردیفی برای عملیات گروهی */
  rowSelection?: {
    active?: boolean;
    idAccessor?: string;
    selectableWhen?: { field?: string; eq?: string };
  } | null;
  /** روی `kind: chart`: تنظیمات نمودارهای MUI X Charts */
  chart?: {
    type?: 'bar' | 'line' | 'area' | 'pie';
    title?: string;
    height?: number;
    /** کلید محور X یا دسته‌بندی؛ پیش‌فرض: `label` */
    xKey?: string;
    /** برای pie label؛ اگر نباشد `xKey` استفاده می‌شود */
    labelKey?: string;
    /** نمایش legend */
    legend?: boolean;
    /** لیست سری‌ها؛ برای pie معمولاً یک سری */
    series?: Array<{
      id?: string;
      label: string;
      dataKey: string;
      color?: string;
      stack?: string;
    }>;
  } | null;
  config?: {
    tabs?: Array<{ key?: string; title?: string }>;
    fields?: string[];
    formPresentation?: 'inline' | 'dialog';
    dialogTriggerLabel?: string;
    dialogTitle?: string;
    dialogTriggerAlign?: 'left' | 'right' | 'center';
    /** جایگزین برای `dialog.openVia` روی فرم */
    formOpenVia?: 'row';
    /** فیلترهای ثابت GET لیست (مثلاً status=FINAL_REGISTERED) */
    defaultFieldFilters?: Record<string, string>;
  } | null;
  /**
   * اگر ست باشد، فقط با یکی از این نقش‌ها رندر می‌شود؛
   * اگر خالی/نباشد از `route.allowed_roles` و سپس `page.allowed_roles` (همان قرارداد مسیر).
   */
  allowed_roles?: string[];
  /**
   * بسته به `kind`:
   * - فرم: `{ key }` به فایل form-spec
   * - presentation: `{ key }` به presentation-spec
   * - flow-inbox / flow-outbox: `{ keys: string[]; role?: string }` ورودی؛ `{ keys; actor?: string }` خروجی
   */
  spec?: {
    key?: string;
    name?: string;
    /** کلیدهای فلو (نام فایل بدون `.json` یا همان `flow.key`) */
    keys?: string[];
    /**
     * فقط `flow-inbox`: نگاشت نقش IAM (`user.activeRole`) → نقش گردشکار در فلو (`assigneeRole`).
     * اگر خالی باشد از `role` ثابت استفاده می‌شود.
     */
    roleByIamActiveRole?: Record<string, string>;
    /** فقط `flow-inbox`: فیلتر `assignedRole` در API وقتی نگاشت بالا نیست */
    role?: string;
    /** فقط `flow-outbox`: فیلتر `actor` برای تسک‌های بسته — در رانتایم از `sessionUserId` استفاده می‌شود */
    actor?: string;
    /** فقط `flow-start`: برچسب دکمه به‌ازای هر کلید فلو */
    labels?: Record<string, string>;
  } | null;
};

/** تراز برگ چیدمان در امتداد محور اصلی والد (`stack` افقی/عمودی) */
export type SpecLayoutLeafAlign = 'start' | 'center' | 'end';

/** برگ چیدمان: فقط `id`، یا به‌همراه تراز / پر کردن فضای flex */
export type SpecLayoutLeaf = {
  id: string;
  /** صریحاً `component` معادل حذف `kind` است — همان برگ ارجاع به کامپوننت */
  kind?: 'component';
  /** تراز محتوا در امتداد محور اصلی والد (مثلاً چپ/وسط/راست در ردیف) */
  align?: SpecLayoutLeafAlign;
  /** پر کردن فضای باقی‌مانده در flex والد (`flex-grow`) */
  grow?: boolean;
};

/** گره چیدمان: برگ با `id`، یا `stack` / `split` تو در تو */
export type SpecLayoutNode =
  | SpecLayoutLeaf
  | {
      kind: 'stack';
      direction?: 'vertical' | 'horizontal';
      gap?: string | number;
      children: SpecLayoutNode[];
    }
  | {
      kind: 'split';
      ratio?: number[];
      gap?: string | number;
      children: SpecLayoutNode[];
    };

/** برگ کامپوننت: `id` بدون `kind`، یا با `kind: 'component'` (معادل پیش‌فرض). */
export function isSpecLayoutComponentLeaf(node: SpecLayoutNode): node is SpecLayoutLeaf {
  if (typeof node !== 'object' || node === null || !('id' in node)) return false;
  if (!('kind' in node)) return true;
  return (node as { kind?: unknown }).kind === 'component';
}

/** ریشه چیدمان: ستون/ردیف (`stack`) یا گرید با `areas` */
export type SpecRouteLayout =
  | {
      kind: 'stack';
      direction?: 'vertical' | 'horizontal';
      gap?: string | number;
      children: SpecLayoutNode[];
    }
  | {
      kind: 'grid';
      columns?: number | Record<string, number>;
      gap?: string | number;
      areas: Array<{ id: string; column?: string; align?: SpecLayoutLeafAlign; grow?: boolean }>;
    };


export type SpecTablePaginationConfig = {
  mode: 'server' | 'client';
  page: number;
  pageSize: number;
  /** در حالت server از پاسخ API؛ در client نادیده گرفته می‌شود */
  total: number;
  options: number[];
  onChange: (partial: { page?: number; pageSize?: number }) => void;
};

export type SpecRoute = {
  path: string;
  title?: string;
  function_type?: string;
  sort_order?: number;
  disabled?: boolean;
  meta?: {
    layout?: SpecRouteLayout;
    components?: SpecComponent[];
    /** با `function_type: navigation` — مقصد ریدایرکت (معمولاً پسوند نسبت به صفحه، مثل `/apps`) */
    target?: string;
    /**
     * اگر `false` باشد، عنوان مسیر (`route.title`) بالای محتوا (h1 در SpecDrivenPageRoute) رندر نمی‌شود.
     * منوی سایدبار از `page.title` استفاده می‌کند؛ برای مخفی کردن فقط هدر صفحه بدون خالی کردن `route.title`.
     */
    showRouteHeading?: boolean;
  } | null;
};


export type FrontendSpecItem = {
  title?: string;
  pages: PageTabsConfig[];
};

export type ServiceAction = { method?: string; path?: string; name?: string };

export type ServiceController = {
  name?: string;
  path?: string;
  description?: string;
  require_login?: boolean;
  allowed_roles?: string[];
  actions?: Array<ServiceAction & { require_login?: boolean; allowed_roles?: string[]; description?: string }>;
};

export type ServiceSpecItem = {
  name?: string;
  title?: string;
  base_url?: string;
  /** مسیر permissions ماژول — برای module access در shell (مثلاً `/config/permissions`) */
  permissions_path?: string;
  controllers?: ServiceController[];
};

/** Aggregate سرویس در runtime (هم‌ارز `service.json` + فایل‌های تک‌سرویس). */
export type ServiceSpec = {
  name?: string;
  title?: string;
  base_url?: string;
  controllers?: ServiceController[];
  services?: ServiceSpecItem[];
};



/**
 * فایل `entityCore.externalServices` — فقط نام و kind؛ بدون host/secret.
 * اتصال runtime: پیشوند متغیرهای `.env` از `specFolder + name` با
 * `externalServiceEnvKeyPrefix(specFolder, name)` (ماژول `externalServiceEnv`).
 */
export type ExternalServiceBinding = {
  name: string;
  kind: 'esxi' | 'kafka' | 'http' | 'custom' | string;
  title?: string;
  description?: string;
};

export type ExternalServicesSpec = {
  external_services: ExternalServiceBinding[];
};

export type SpecRuntimePayload = {
  specFolder: string;
  specsWorkspaceIndex?: number;
  frontend: FrontendSpec & { frontends?: FrontendSpecItem[] };
  service: ServiceSpec & { services?: ServiceSpecItem[] };
  /** اختیاری: binding سرویس‌های خارجی (`index` → `entityCore.externalServices`). */
  externalServices?: ExternalServicesSpec;
  /** از `GET /specs/:folder` وقتی `*.frontend-skin.json` کنار frontend وجود دارد */
  frontendSkin?: unknown;
  /** از import محصول؛ `role_notation` ↔ `role_title` */
  productRoles?: ProductRoleTitleEntry[];
};

