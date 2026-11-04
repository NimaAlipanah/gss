/** شرط نمایش فیلد در فرم پویا؛ به `FieldDependency` در shared-ui نگاشت می‌شود. */
export type RelevantWhenSpec = {
    field: string;
    /** وقتی مقدار فیلد مرجع دقیقاً برابر این باشد */
    equals?: unknown;
    /** وقتی مقدار فیلد مرجع یکی از این آرایه باشد */
    in?: unknown[];
};

/** آیتم enum با برچسب نمایشی (افزونه نسبت به JSON Schema کلاسیک). */
export type SchemaEnumLabeledItem = { value: string; label: string };

/** نحوهٔ نمایش آرایهٔ آبجکت در فرم اسکیما-محور (`x-ui.arrayItemPresentation` روی خودِ فیلد آرایه). */
export type ArrayItemPresentation = 'accordion' | 'datagrid' | 'fragment';

/**
 * - `tab`: روی `items` آرایه با `oneOf` و ref به آبجکت‌ها.
 * - `button-group`: روی یک property با `oneOf` فقط از انواع ساده (رشته/عدد/بولی/null).
 */
export type OneOfItemPresentation = 'tab' | 'button-group';

/** شاخه‌های مجاز برای `oneOfItemPresentation: button-group`. */
export type OneOfPrimitiveBranchKind = 'string' | 'number' | 'boolean' | 'null';

/** نحوهٔ نمایش یک فیلد آبجکت توکار با `widget: schema-driven-object-form` وقتی والد چند سگمنت دارد (آکاردیون سطح والد). */
export type ObjectNestedPresentation = 'accordion' | 'fragment';

/** منبع گزینهٔ Select از API (نگاشت پارامترهای query به فیلدهای هم‌سطح در همان آبجکت فرم). */
export type OptionsDataSourceSpec = {
    endpoint: string;
    paramMap?: Record<string, string>;
    /** نام کلیدهایی که در `params` باید پر باشند تا fetch انجام شود (مثلاً `serviceName`). */
    requiredParamKeys?: string[];
};

export type JsonSchemaObject = {
    type?: string | string[];
    /** رشته‌ها یا `{ value, label }` برای UI */
    enum?: string[] | SchemaEnumLabeledItem[];
    allOf?: JsonSchemaObject[];
    oneOf?: JsonSchemaObject[];
    properties?: Record<string, JsonSchemaObject>;
    items?: JsonSchemaObject;
    required?: string[];
    additionalProperties?: boolean | JsonSchemaObject;
    $ref?: string;
    /** برای `kind` ثابت در oneOf (مثلاً `"stack"`). */
    const?: unknown;
    title?: string;
    description?: string;
    minItems?: number;
    'x-ui'?: {
        hiddenInForm?: boolean;
        widget?:
        | 'textarea'
        | 'json'
        | 'json-monaco-editor'
        | 'chipList'
        | 'tags'
        | 'schema-driven-object-form'
        | 'entity-attribute-path'
        | 'role-notation';
        /** ارجاع معنایی به یک منبع گزینه (مثلاً شناسه نودهای فلو) */
        ref?: string;
        /** وقتی ویجت `schema-driven-object-form` است و `$ref` به `$defs` ندارد، نام بخش هدف در `$defs` */
        objectDefName?: string;
        /** جهت ورودی در فرم (روی `FormField.dir` اعمال می‌شود) */
        dir?: 'ltr' | 'rtl' | 'auto';
        /** نوع native ورودی HTML برای فیلد متنی از اسکیما (مثلاً `color` برای `cssColorString`). */
        inputType?: string;
        /** گزینه‌های داینامیک برای `select` (به‌جای یا علاوه بر `enum`) */
        optionsDataSource?: OptionsDataSourceSpec;
        /**
         * فقط برای `formField.id` با `widget: entity-attribute-path`: اندپوینت فهرست مسیرهای entity.attr
         * (پارامترهای مسیر مثل `:specFolder` در زمان fetch با مقادیر زمینهٔ ادیتور جایگزین می‌شوند).
         */
        pathsOptionsDataSource?: OptionsDataSourceSpec;
        /**
         * فقط روی property با `type: array` که آیتم‌ها آبجکت اسکیما-محورند:
         * نحوهٔ لیست آیتم‌ها در `SchemaDrivenObjectForm`.
         */
        arrayItemPresentation?: ArrayItemPresentation;
        /** برای `arrayItemPresentation: datagrid` — ترتیب و فهرست کلیدهای ستون (در غیر این صورت از اسکیمای آیتم حدس زده می‌شود) */
        dataGridColumnKeys?: string[];
        /**
         * فقط برای property آبجکت با `schema-driven-object-form`: وقتی والد چند بخش دارد، این زیرفرم داخل آکاردیون جدا باشد یا مستقیم (fragment).
         * پیش‌فرض: accordion.
         */
        objectItemPresentation?: ObjectNestedPresentation;
        /**
         * - روی `items` آرایه با `widget: schema-driven-object-form`: هر شاخهٔ `oneOf` با `$ref` در تب.
         * - روی property با `oneOf` اسکالر: انتخاب نوع با دکمهٔ گروهی (`button-group`).
         */
        oneOfItemPresentation?: OneOfItemPresentation;
        /** برای آبجکت‌های توکار: سوییچ بین فرم و ویرایش JSON در همان بخش. */
        toggleJsonEditor?: boolean;
    };
    /** نمایش این property فقط وقتی شرط روی فیلد دیگر در همان آبجکت برقرار است */
    'x-relevantWhen'?: RelevantWhenSpec;
};

export type SchemaPayload = {
    $defs?: Record<string, JsonSchemaObject>;
};
