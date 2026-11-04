
export interface PresentationSpec {
  key: string;
  name: string;
  description?: string;
  slides: PresentationNode[];
  settings?: PresentationSpecSettings;
  /**
   * الگوهای قابل استفاده با نود `type: template` (`template` = همان `id` ریشهٔ الگو).
   * هر آیتم ریشهٔ یک درخت نمایش است (مثلاً `type: card`).
   */
  templates?: PresentationNode[];
}

export interface PresentationSpecSettings {
  dir?: 'ltr' | 'rtl';
  slidesShowStepper?: boolean;
}



export interface PresentationNode {
  id: string;
  type: PresentationNodeType;
  /** نودهای فرزند؛ برای `type: template` معمولاً خالی است. */
  components?: PresentationNode[];
  /** برای `type: icon` — نام لیگچر Material Icons؛ با دادهٔ زنده روی همان `id` قابل override است. */
  name?: string;
  /** برای `type: typography` — متن پیش‌فرض؛ اگر ردیف داده برای همین `id` مقدار داشت، همان اولویت دارد. */
  content?: string;
  /** مسیر استاتیک برای کارت‌های قابل کلیک؛ اگر ردیف دادهٔ زنده برای همین `id` آبجکت با `href` بدهد، همان اولویت دارد. */
  href?: string;
  /**
   * مسیر SPA برای ناوبری با React Router (`Link` / `to`)؛ برای `link`، `button` (به‌عنوان لینک)، و کارت قابل کلیک.
   * اگر ردیف دادهٔ زنده آبجکت با `navigateTo` بدهد، همان اولویت دارد. وقتی مقدار دارد، هدف لینک از این فیلد است (نه `href`).
   */
  navigateTo?: string;
  /** برای `type: progress` — مسیر مقدار ۰–۱۰۰. */
  valueFrom?: string;
  showWhen?: ConditionObject | ConditionGroup;
  layout?: PresentationLayout;
  style?: Record<string, unknown>;
  settings?: NodeSettings;
  dataSource?: DataSourceConfig;
  /** فقط برای `type: template`: شناسهٔ الگو در `PresentationSpec.templates`. */
  template?: string;
  /** فقط برای `type: template`: مقادیر برای جایگزینی `{{کلید}}` در متن الگو. */
  templateData?: Record<string, unknown>;
  /**
   * فقط برای `type: button-form`: فیلدهای فرم (معمولاً `hidden`)؛ همهٔ فیلدها در UI پنهان و فقط دکمهٔ submit دیده می‌شود.
   */
  fields?: PresentationButtonFormField[];
  /** فقط برای `button-form`؛ پیش‌فرض `get`. */
  formMethod?: 'get' | 'post';
  /** فقط برای `button-form`؛ خالی یا حذف = همان URL فعلی. */
  formAction?: string;
  /**
   * فقط برای `button-form`: ارسال با fetch به سرویس (invoke-spec) به‌جای ارسال کلاسیک فرم.
   * نیاز به `onButtonFormSubmit` روی `SpecPresentationView` دارد.
   */
  submitService?: PresentationSubmitServiceRef | PresentationSubmitServiceRef[];
  /**
   * حالت‌های نمایشی نود که با شرط‌های داده‌ای فعال می‌شوند.
   * اولین حالت منطبق با بالاترین `priority` روی نود پایه patch می‌شود.
   */
  stateVariants?: PresentationNodeStateVariant[];
}

export interface PresentationNodeStateVariant {
  /** شناسه خوانا مثل `loading`, `error`, `selected`. */
  id: string;
  /** شرط فعال‌سازی حالت با همان قرارداد showWhen. */
  when: ConditionObject | ConditionGroup;
  /** اولویت بیشتر = اعمال زودتر (پیش‌فرض 0). */
  priority?: number;
  /** فقط تفاوت‌ها نسبت به نود پایه. */
  patch?: PresentationNodeStatePatch;
}

export interface PresentationNodeStatePatch {
  name?: string;
  content?: string;
  href?: string;
  navigateTo?: string;
  components?: PresentationNode[];
  layout?: PresentationLayout;
  style?: Record<string, unknown>;
  settings?: NodeSettings;
  dataSource?: DataSourceConfig;
  template?: string;
  templateData?: Record<string, unknown>;
  fields?: PresentationButtonFormField[];
  formMethod?: 'get' | 'post';
  formAction?: string;
  submitService?: PresentationSubmitServiceRef | PresentationSubmitServiceRef[];
  showWhen?: ConditionObject | ConditionGroup;
}

/** یک ارجاع سرویس برای button-form (هم‌ارز `service` کامپوننت رانتایم). */
export interface PresentationSubmitServiceRef {
  name: string;
  controller: string;
  action: string;
}

export type PresentationButtonFormSubmitArgs = {
  nodeId: string;
  values: Record<string, string>;
  /** یک یا چند سرویس؛ چندتایی در یک درخواستٔ invoke-spec batch ارسال می‌شود. */
  submitServices: PresentationSubmitServiceRef[];
  formMethod: 'get' | 'post';
};

export type PresentationButtonFormSubmitResult =
  | { ok: true }
  | { ok: false; message: string };

export type PresentationButtonFormSubmitHandler = (
  args: PresentationButtonFormSubmitArgs,
) => Promise<PresentationButtonFormSubmitResult>;


/** ارجاع به یک نود در `components` با همان `id` (برای ترتیب در `layout.children`). */
export interface PresentationLayoutChildRef {
  id: string;
  /**
   * فقط برای `stack` با `direction: horizontal`: پیش‌فرض `grow` (تقسیم عرض).
   * `auto` = عرض طبیعی محتوا (مثلاً ستون آیکن ثابت کنار متن).
   */
  flex?: 'grow' | 'auto';
}

export type PresentationLayoutChildSlot =
  | PresentationLayoutChildRef
  | PresentationLayout
  | PresentationNode;

export interface PresentationLayout {
  kind: 'grid' | 'stack' | 'split';
  children: PresentationLayoutChildSlot[];
  direction?: 'vertical' | 'horizontal';
  gap?: string | number;
  /** فقط برای `stack` افقی: شکستن به چند سطر (ریسپانسیو). */
  flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  /** وقتی `flexWrap` غیر از `nowrap`: تراز سطرهای اضافه. */
  alignContent?:
    | 'flex-start'
    | 'center'
    | 'flex-end'
    | 'stretch'
    | 'space-between'
    | 'space-around';
  /** فقط برای `stack`: تراز روی محور عمود بر جهت فلکس (مثلاً وسط‌چین برای ستون آیکون+برچسب). */
  alignItems?: 'stretch' | 'center' | 'flex-start' | 'flex-end';
  /** فقط برای `stack`: تراز روی محور اصلی (مثلاً `center` برای وسط‌چین عمودی در کارت‌های هم‌قد). */
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
}

export type PresentationNodeType =
  | 'card'
  | 'datagrid'
  | 'typography'
  | 'image'
  | 'video'
  | 'audio'
  | 'chart'
  | 'table'
  | 'list'
  | 'link'
  | 'icon'
  | 'divider'
  | 'spacer'
  | 'button'
  /** فرم با فیلدهای مخفی و یک دکمهٔ submit (مثلاً فیلتر با query string). */
  | 'button-form'
  | 'button-group'
  | 'icon-button'
  | 'chip'
  | 'progress'
  /** نقشهٔ تعاملی استان‌های ایران */
  | 'province-map'
  | 'territory-tree'
  | 'tab'
  | 'panel'
  | 'accordion'
  | 'drawer'
  | 'modal'
  | 'shell-menu'
  | 'shell-sidebar-nav'
  | 'datetime-card'
  | 'shell-role-switcher'
  | 'shell-user-menu-profile'
  | 'shell-user-menu-roles'
  | 'shell-user-menu-logout'
  /** ارجاع به `templates[]` با جایگزینی `templateData` و بازنگری شناسه‌ها به `id` همین نود. */
  | 'template';


export interface NodeSettings {
  sanitizeProfile?: 'strict' | 'rich';
  /** برای `type: button`: نام لیگچر Material Icons به‌عنوان آیکن دکمه (مثلاً `refresh`). */
  icon?: string;
  /**
   * برای `type: chart`: همان قرارداد `chart` روی کامپوننت رانتایم (`kind: chart`).
   * اگر `series` خالی باشد، از ستون‌های عددی ردیف‌ها (غیر از محور X) سری ساخته می‌شود؛ وگرنه از `value`.
   */
  chart?: {
    type?: 'bar' | 'line' | 'area' | 'pie';
    title?: string;
    height?: number;
    xKey?: string;
    labelKey?: string;
    legend?: boolean;
    series?: Array<{
      id?: string;
      label: string;
      dataKey: string;
      color?: string;
      stack?: string;
    }>;
  };
}

/** فیلد داخل `button-form`؛ فعلاً فقط `hidden` پشتیبانی می‌شود. */
export interface PresentationButtonFormField {
  id: string;
  type: 'hidden' | 'text' | 'select' | 'jalali-date';
  value?: string;
  /** نام پارامتر در ارسال فرم؛ پیش‌فرض همان `id`. */
  name?: string;
  label?: string;
  placeholder?: string;
  /** برای select — مسیر آرایه در `values` */
  optionsFrom?: string;
  valueField?: string;
  labelField?: string;
  emptyOptionLabel?: string;
}


export type DataSourceMethod = 'GET' | 'POST';

/** Params sent to the endpoint. Can be static or a function of form values. */
export type DataSourceParams =
  | Record<string, unknown>
  | ((formValues: Record<string, unknown>) => Record<string, unknown>);


export interface DataSourceConfig {
  /** نام سرویس در import (canonical؛ alias قدیمی `serviceName` در دادهٔ قدیمی ممکن است). */
  name: string;
  controller: string;
  action: string;
  query?: Record<string, string> | Array<{ name: string; value: string }>;
  requiredParamKeys?: string[];
}




// Field condition for dependencies and conditional validation
export interface ConditionObject {
  field: string;
  operator: ComparisonOperator;
  value?: unknown;
}

// Comparison operators for conditions
export type ComparisonOperator =
  | 'eq'        // equals
  | 'neq'       // not equals
  | 'gt'        // greater than
  | 'gte'       // greater than or equal
  | 'lt'        // less than
  | 'lte'       // less than or equal
  | 'in'        // in array
  | 'nin'       // not in array
  | 'contains'      // string/array contains
  | 'notContains'   // string/array doesn't contain
  | 'startsWith'    // string starts with
  | 'endsWith'      // string ends with
  | 'matches'       // regex match
  | 'notMatches'    // regex doesn't match
  | 'empty'         // is empty/null/undefined
  | 'notEmpty'      // is not empty
  | 'between'       // number between [min, max]
  | 'notBetween'    // number not between
  | 'lengthEq'      // string/array length equals
  | 'lengthGt'      // string/array length greater than
  | 'lengthLt'      // string/array length less than
  | 'hasKey'        // object has key
  | 'isType';       // value is type (string, number, boolean, array, object)


// Group of conditions with logical operators
export interface ConditionGroup {
  operator: 'and' | 'or' | 'not';
  conditions: Array<ConditionObject | ConditionGroup>;
}