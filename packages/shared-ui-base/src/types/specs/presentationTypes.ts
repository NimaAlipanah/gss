import { ReactNode } from 'react';
import type { ConditionObject, ConditionGroup } from './conditionTypes';
import type { DataSourceConfig } from './dataServiceCallTypes';
import type { Palette } from '@mui/material/styles';


export type ExpandPresentationTemplateOptions = {
  palette?: Palette;
  rowValues?: Record<string, unknown>;
  /** وقتی true، اعداد جایگزین‌شده در placeholder به ارقام فارسی تبدیل می‌شوند. */
  usePersianDigits?: boolean;
};

export type SubstitutePresentationPlaceholdersOptions = {
  usePersianDigits?: boolean;
};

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
  /** برای `type: button` و `button-form` — برچسب دکمه (جایگزین `content`). */
  label?: string;
  /** برای `type: button` و `button-form` — آیکن Material Icons. */
  icon?: string;
  /** برای `type: progress` — مسیر مقدار ۰–۱۰۰ (مثلاً `presentation.capacityProgressRate`). */
  valueFrom?: string;
  /** مسیر استاتیک برای کارت‌های قابل کلیک؛ اگر ردیف دادهٔ زنده برای همین `id` آبجکت با `href` بدهد، همان اولویت دارد. */
  href?: string;
  /**
   * مسیر SPA برای ناوبری با React Router (`Link` / `to`)؛ برای `link`، `button` (به‌عنوان لینک)، و کارت قابل کلیک.
   * اگر ردیف دادهٔ زنده آبجکت با `navigateTo` بدهد، همان اولویت دارد. وقتی مقدار دارد، هدف لینک از این فیلد است (نه `href`).
   */
  navigateTo?: string;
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

export type PresentationActionHandler = (args: {
  action: string;
  nodeId: string;
}) => Promise<void>;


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
  /** فقط برای `grid`: مثلاً `repeat(3, minmax(0, 1fr))`. */
  gridTemplateColumns?: string;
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
  | 'chip'
  /** دکمهٔ آیکن با action رانتایم — `settings.presentationAction` */
  | 'icon-button'
  /** نوار پیشرفت determinate — مقدار از `valueFrom` یا `settings.progress.valueFrom`. */
  | 'progress'
  /** نوار افقی چند-segment (توزیع آماری) — `settings.stackedBar.segments`. */
  | 'stacked-bar'
  /** نقطهٔ رنگی (legend / headline) — `settings.colorDot.color`. */
  | 'color-dot'
  /** نقشهٔ تعاملی استان‌های ایران — داده از `dataSource.path` (پیش‌فرض `provinceMapMetrics`). */
  | 'province-map'
  /** درخت تعاملی استان/منطقه/مدرسه — داده از `id` نود (مثلاً `preRegCases.byProvince`). */
  | 'territory-tree'
  | 'tab'
  | 'panel'
  | 'accordion'
  | 'drawer'
  | 'modal'
  /** ریشهٔ منوی کاربر داخل `MUI Menu` — بدون Paper؛ فرزندان باید نودهای shell-user-menu-* یا divider باشند. */
  | 'shell-menu'
  /** منوی بخش‌بندی‌شده سایدبار — داده از `values['shell.nav_sections']`. */
  | 'shell-sidebar-nav'
  /** کارت تاریخ/ساعت فارسی — زنده؛ اختیاری `outerBg` از `values` (معمولاً `app.datetime`). */
  | 'datetime-card'
  /** سوییچ نقش فعال در فوتر سایدبار — داده از `values.app.user.roles`. */
  | 'shell-role-switcher'
  /** سطر نمایه (نام + نام کاربری) — داده از `UserMenuShellContext`. */
  | 'shell-user-menu-profile'
  /** فهرست نقش‌ها با سوئیچ زنده — داده از `UserMenuShellContext`. */
  | 'shell-user-menu-roles'
  /** خروج — `onLogout` از `UserMenuShellContext`. */
  | 'shell-user-menu-logout'
  /** ارجاع به `templates[]` با جایگزینی `templateData` و بازنگری شناسه‌ها به `id` همین نود. */
  | 'template';


export interface NodeSettings {
  sanitizeProfile?: 'strict' | 'rich';
  /** برای `type: button`: نام لیگچر Material Icons به‌عنوان آیکن دکمه (مثلاً `refresh`). */
  icon?: string;
  /** برای `type: button-form`: فقط آیکن submit بدون متن (مثل IconButton legacy). */
  submitIconOnly?: boolean;
  /** برای `type: button-form`: commit فیلتر بلافاصله پس از تغییر (بدون submit). */
  liveFilterCommit?: boolean;
  /** برای `type: progress`: مسیر عددی ۰–۱۰۰ در `values`. */
  progress?: { valueFrom?: string };
  /** برای `type: province-map`: مسیر آرایهٔ متریک استان‌ها در `values`. */
  provinceMap?: { dataFrom?: string };
  /** برای `type: territory-tree`: حالت پرونده/ظرفیت و بارگذاری تنبل. */
  territoryTree?: {
    mode?: 'cases' | 'capacity';
    lazySchools?: boolean;
    /** query params برای fetch تنبل مدارس — از اسپک محصول (مثلاً `{ "track": "shahed" }`) */
    lazyFetchParams?: Record<string, string>;
    /** برچسب‌های UI — merge با `values.territoryTreeLabels` */
    labels?: Record<string, unknown>;
    emptyTitle?: string;
    emptyDescription?: string;
  };
  /** برای `type: button-form`: دکمه پاک کردن فیلترها. */
  showClearFilters?: boolean;
  /** برای `type: button-form`: بدون دکمه submit (فیلتر لحظه‌ای با liveFilterCommit). */
  hideSubmitButton?: boolean;
  /** برای `type: icon-button`: شناسهٔ action در `route.meta.presentationActions`. */
  presentationAction?: string;
  /** برای `type: icon-button`: متن tooltip. */
  tooltip?: string;
  /** برای `type: icon-button`: آیکن سفارشی (مثلاً `excel` برای خروجی اکسل). */
  iconKind?: 'material' | 'excel';
  /**
   * برای `type: icon-button`: غیرفعال وقتی مسیر در values برقرار است.
   * `{ path, eq?, truthy?, empty? }`
   */
  disabledWhen?: {
    path: string;
    eq?: unknown;
    truthy?: boolean;
    empty?: boolean;
  };
  /** مقادیر پس از پاک کردن فیلترها. */
  clearFilterValues?: Record<string, string>;
  /** برای `type: button-form`: با تغییر فیلد، فیلدهای وابسته را خالی کن (مثلاً منطقه → مدرسه). */
  cascadeClearFields?: Record<string, string[]>;
  /** برای `type: panel`: پر کردن سلول stack افقی — عرض از wrapper، panel داخلی 100%. */
  stackCellFill?: boolean;
  /** برای `type: stacked-bar`: segmentهای عرض درصدی. */
  stackedBar?: {
    height?: number;
    segments?: Array<{ widthFrom?: string; color?: string; opacity?: number }>;
  };
  /** برای `type: color-dot`: اندازه و رنگ نقطه. */
  colorDot?: { size?: number; color?: string; opacity?: number; ring?: boolean };
  /**
   * برای `type: chart`: همان قرارداد `chart` روی کامپوننت رانتایم (`kind: chart`).
   * اگر `series` خالی باشد، از ستون‌های عددی ردیف‌ها (غیر از محور X) سری ساخته می‌شود؛ وگرنه از `value`.
   */
  chart?: {
    type?: 'bar' | 'line' | 'area' | 'pie';
    title?: string;
    height?: number;
    /** مسیر آرایهٔ داده در `values` — پیش‌فرض: `node.id` */
    dataFrom?: string;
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
  /** برای `type: tab`: commit شناسهٔ تب فعال در فیلتر live. */
  tabLiveFilter?: {
    field: string;
    valueFromTabId?: boolean;
  };
  /** برای `type: table`: ستون‌های ساختاریافته (ردیف، عنوان+زیرعنوان، progress، …). */
  table?: {
    columns?: Array<{
      key: string;
      label: string;
      align?: 'left' | 'center' | 'right';
      type?: 'text' | 'number' | 'subtitle' | 'progressPercent' | 'rowIndex';
      width?: number | string;
      bold?: boolean;
      color?: string;
    }>;
    stickyHeader?: boolean;
    maxHeight?: number;
    emptyMessage?: string;
    minWidth?: number;
  };
  /** برای `type: list`: رندر ردیف‌های غنی (کارتابل، آخرین پرونده‌ها، …) */
  list?: {
    itemHref?: string;
    primaryField?: string;
    secondaryTemplate?: string;
    metaTemplate?: string;
    statusField?: string;
    statusColorField?: string;
    iconName?: string;
    emptyTitle?: string;
    emptyDescription?: string;
  };
}

/** فیلد داخل `button-form` — hidden، text، select، jalali-date. */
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
  /** برای select — گزینه‌های ثابت `{ value, label }` وقتی `optionsFrom` نیست */
  options?: Array<{ value: string; label: string }>;
  valueField?: string;
  labelField?: string;
  emptyOptionLabel?: string;
}







export interface SpecPresentationViewProps {
  spec: PresentationSpec;
  values?: Record<string, unknown>;
  className?: string;
  linkBasePath?: string;
  onButtonFormSubmit?: PresentationButtonFormSubmitHandler;
  /** برای `type: icon-button` — handler از رانتایم spec-kernel. */
  onPresentationAction?: PresentationActionHandler;
  /** برای `type: province-map` — بارگذاری گزارش تحلیلی (بازهٔ زمانی). */
  provinceMap?: {
    fetchAnalytics?: (params: {
      from?: string;
      to?: string;
      bucket?: string;
    }) => Promise<Array<Record<string, unknown>> | null>;
    filterFrom?: string;
    filterTo?: string;
  };
  /** برای `type: territory-tree` — بارگذاری تنبل مدارس منطقه. */
  territoryTree?: {
    fetchTerritorySchools?: (params: {
      territoryRegionPath: string;
      page?: number;
      pageSize?: number;
      filterParams?: Record<string, string>;
    }) => Promise<{
      items: Array<Record<string, unknown>>;
      total: number;
      page: number;
      pageSize: number;
    }>;
    fetchCapacitySchools?: (params: {
      academicYearId: string;
      provincePath: string;
      regionPath: string;
      page?: number;
      pageSize?: number;
    }) => Promise<{
      items: Array<Record<string, unknown>>;
      total: number;
      page: number;
      pageSize: number;
    }>;
    statusLabels?: Record<string, string>;
  };
  /**
   * `menu`: رندر برای قرارگیری داخل `MUI Menu` — بدون کانتینر اضافه و بدون `Box` دور هر نود
   * (نودهای `shell-user-menu-*` باید داخل `UserMenuShellProvider` باشند).
   */
  variant?: 'default' | 'menu';
}

export type PresentationNodeViewProps = {
  node: PresentationNode;
};











export type PresentationLayoutBoxProps = {
  layout: PresentationLayout | undefined;
  children: ReactNode;
  className?: string;
  /** هم‌تراز با ترتیب `children`؛ برای `stack` افقی جهت `flex` هر ستون. */
  orderedChildIds?: string[];
  /** از `layout.children`؛ اگر برای `id` مقداری نباشد، پیش‌فرض `grow` (به‌جز تک‌فرزند). */
  childFlexById?: Record<string, 'grow' | 'auto'>;
  /** ارتفاع صریح هر فرزند در `stack` افقی (مثلاً segmentهای bar). */
  childPanelHeights?: Record<string, string | number>;
  /** عرض صریح هر فرزند در `stack` افقی (مثلاً segmentهای bar). */
  childExplicitWidths?: Record<string, string | number>;
  /** حداکثر عرض هر فرزند در `stack` افقی با wrap (مثلاً کارت ۳ ستونه). */
  childMaxWidths?: Record<string, string | number>;
};



export type PresentationRenderChild = (child: PresentationNode) => ReactNode;

export type PresentationNodeRenderProps = {
  node: PresentationNode;
  renderChild: PresentationRenderChild;
};


export type PresentationValuesContextValue = {
  values: Record<string, unknown>;
  usePersianDigits?: boolean;
};

export type PresentationTemplatesMap = ReadonlyMap<string, PresentationNode>;






// export interface PresentationSpec {
//   key: string;
//   name: string;
//   description?: string;
//   slides: PresentationNode[];
//   settings?: PresentationSpecSettings;
//   /**
//    * الگوهای قابل استفاده با نود `type: template` (`template` = همان `id` ریشهٔ الگو).
//    * هر آیتم ریشهٔ یک درخت نمایش است (مثلاً `type: card`).
//    */
//   templates?: PresentationNode[];
// }

// export interface PresentationSpecSettings {
//   dir?: 'ltr' | 'rtl';
//   slidesShowStepper?: boolean;
// }



// export interface PresentationNode {
//   id: string;
//   type: PresentationNodeType;
//   /** نودهای فرزند؛ برای `type: template` معمولاً خالی است. */
//   components?: PresentationNode[];
//   /** برای `type: icon` — نام لیگچر Material Icons؛ با دادهٔ زنده روی همان `id` قابل override است. */
//   name?: string;
//   /** برای `type: typography` — متن پیش‌فرض؛ اگر ردیف داده برای همین `id` مقدار داشت، همان اولویت دارد. */
//   content?: string;
//   /** مسیر استاتیک برای کارت‌های قابل کلیک؛ اگر ردیف دادهٔ زنده برای همین `id` آبجکت با `href` بدهد، همان اولویت دارد. */
//   href?: string;
//   showWhen?: ConditionObject | ConditionGroup;
//   layout?: PresentationLayout;
//   style?: Record<string, unknown>;
//   settings?: NodeSettings;
//   dataSource?: DataSourceConfig;
//   /** فقط برای `type: template`: شناسهٔ الگو در `PresentationSpec.templates`. */
//   template?: string;
//   /** فقط برای `type: template`: مقادیر برای جایگزینی `{{کلید}}` در متن الگو. */
//   templateData?: Record<string, unknown>;
//   /**
//    * فقط برای `type: button-form`: فیلدهای فرم (معمولاً `hidden`)؛ همهٔ فیلدها در UI پنهان و فقط دکمهٔ submit دیده می‌شود.
//    */
//   fields?: PresentationButtonFormField[];
//   /** فقط برای `button-form`؛ پیش‌فرض `get`. */
//   formMethod?: 'get' | 'post';
//   /** فقط برای `button-form`؛ خالی یا حذف = همان URL فعلی. */
//   formAction?: string;
//   /**
//    * فقط برای `button-form`: ارسال با fetch به سرویس (invoke-spec) به‌جای ارسال کلاسیک فرم.
//    * نیاز به `onButtonFormSubmit` روی `SpecPresentationView` دارد.
//    */
//   submitService?: PresentationSubmitServiceRef | PresentationSubmitServiceRef[];
//   /**
//    * حالت‌های نمایشی نود که با شرط‌های داده‌ای فعال می‌شوند.
//    * اولین حالت منطبق با بالاترین `priority` روی نود پایه patch می‌شود.
//    */
//   stateVariants?: PresentationNodeStateVariant[];
// }

// export interface PresentationNodeStateVariant {
//   /** شناسه خوانا مثل `loading`, `error`, `selected`. */
//   id: string;
//   /** شرط فعال‌سازی حالت با همان قرارداد showWhen. */
//   when: ConditionObject | ConditionGroup;
//   /** اولویت بیشتر = اعمال زودتر (پیش‌فرض 0). */
//   priority?: number;
//   /** فقط تفاوت‌ها نسبت به نود پایه. */
//   patch?: PresentationNodeStatePatch;
// }

// export interface PresentationNodeStatePatch {
//   name?: string;
//   content?: string;
//   href?: string;
//   components?: PresentationNode[];
//   layout?: PresentationLayout;
//   style?: Record<string, unknown>;
//   settings?: NodeSettings;
//   dataSource?: DataSourceConfig;
//   template?: string;
//   templateData?: Record<string, unknown>;
//   fields?: PresentationButtonFormField[];
//   formMethod?: 'get' | 'post';
//   formAction?: string;
//   submitService?: PresentationSubmitServiceRef | PresentationSubmitServiceRef[];
//   showWhen?: ConditionObject | ConditionGroup;
// }

// /** یک ارجاع سرویس برای button-form (هم‌ارز `service` کامپوننت رانتایم). */
// export interface PresentationSubmitServiceRef {
//   name: string;
//   controller: string;
//   action: string;
// }

// export type PresentationButtonFormSubmitArgs = {
//   nodeId: string;
//   values: Record<string, string>;
//   /** یک یا چند سرویس؛ چندتایی در یک درخواستٔ invoke-spec batch ارسال می‌شود. */
//   submitServices: PresentationSubmitServiceRef[];
//   formMethod: 'get' | 'post';
// };

// export type PresentationButtonFormSubmitResult =
//   | { ok: true }
//   | { ok: false; message: string };

// export type PresentationButtonFormSubmitHandler = (
//   args: PresentationButtonFormSubmitArgs,
// ) => Promise<PresentationButtonFormSubmitResult>;


/** ارجاع به یک نود در `components` با همان `id` (برای ترتیب در `layout.children`). */
// export interface PresentationLayoutChildRef {
//   id: string;
//   /**
//    * فقط برای `stack` با `direction: horizontal`: پیش‌فرض `grow` (تقسیم عرض).
//    * `auto` = عرض طبیعی محتوا (مثلاً ستون آیکن ثابت کنار متن).
//    */
//   flex?: 'grow' | 'auto';
// }

// export type PresentationLayoutChildSlot =
//   | PresentationLayoutChildRef
//   | PresentationLayout
//   | PresentationNode;

// export interface PresentationLayout {
//   kind: 'grid' | 'stack' | 'split';
//   children: PresentationLayoutChildSlot[];
//   direction?: 'vertical' | 'horizontal';
//   gap?: string | number;
//   /** فقط برای `stack` افقی: شکستن به چند سطر (ریسپانسیو). */
//   flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
//   /** وقتی `flexWrap` غیر از `nowrap`: تراز سطرهای اضافه. */
//   alignContent?:
//     | 'flex-start'
//     | 'center'
//     | 'flex-end'
//     | 'stretch'
//     | 'space-between'
//     | 'space-around';
//   /** فقط برای `stack`: تراز روی محور عمود بر جهت فلکس (مثلاً وسط‌چین برای ستون آیکون+برچسب). */
//   alignItems?: 'stretch' | 'center' | 'flex-start' | 'flex-end';
//   /** فقط برای `stack`: تراز روی محور اصلی (مثلاً `center` برای وسط‌چین عمودی در کارت‌های هم‌قد). */
//   justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
// }

// export type PresentationNodeType =
//   | 'card'
//   | 'datagrid'
//   | 'typography'
//   | 'image'
//   | 'video'
//   | 'audio'
//   | 'chart'
//   | 'table'
//   | 'list'
//   | 'link'
//   | 'icon'
//   | 'divider'
//   | 'spacer'
//   | 'button'
//   /** فرم با فیلدهای مخفی و یک دکمهٔ submit (مثلاً فیلتر با query string). */
//   | 'button-form'
//   | 'button-group'
//   | 'chip'
//   | 'tab'
//   | 'panel'
//   | 'accordion'
//   | 'drawer'
//   | 'modal'
//   /** ارجاع به `templates[]` با جایگزینی `templateData` و بازنگری شناسه‌ها به `id` همین نود. */
//   | 'template';


// export interface NodeSettings {
//   sanitizeProfile?: 'strict' | 'rich';
//   /** برای `type: button`: نام لیگچر Material Icons به‌عنوان آیکن دکمه (مثلاً `refresh`). */
//   icon?: string;
//   /**
//    * برای `type: chart`: همان قرارداد `chart` روی کامپوننت رانتایم (`kind: chart`).
//    * اگر `series` خالی باشد، از ستون‌های عددی ردیف‌ها (غیر از محور X) سری ساخته می‌شود؛ وگرنه از `value`.
//    */
//   chart?: {
//     type?: 'bar' | 'line' | 'area' | 'pie';
//     title?: string;
//     height?: number;
//     xKey?: string;
//     labelKey?: string;
//     legend?: boolean;
//     series?: Array<{
//       id?: string;
//       label: string;
//       dataKey: string;
//       color?: string;
//       stack?: string;
//     }>;
//   };
// }

// /** فیلد داخل `button-form`؛ فعلاً فقط `hidden` پشتیبانی می‌شود. */
// export interface PresentationButtonFormField {
//   id: string;
//   type: 'hidden';
//   value?: string;
//   /** نام پارامتر در ارسال فرم؛ پیش‌فرض همان `id`. */
//   name?: string;
// }

