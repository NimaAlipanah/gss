/** حداقل فیلدهای لازم برای تطبیق با کنترلر import */
export type ServiceControllerLike = {
    name?: string;
    path?: string;
    description?: string;
    require_login?: boolean;
    allowed_roles?: string[];
    actions?: unknown;
};

export type ServiceActionLike = Record<string, unknown> & { method?: string; path?: string; name?: string };

export type ServicesCatalogEntry = {
    specFolder: string;
    /** هم‌خوان با پاسخ بک‌اند `inspector/services-catalog` وقتی چند SPECS_ROOT دارید */
    specsWorkspaceIndex?: number;
    services: Array<{
        name?: string;
        title?: string;
        base_url?: string;
        controllers?: ServiceControllerLike[];
    }>;
};

export type ServicesCatalogResponse = { items: ServicesCatalogEntry[] };

export type FlatActionRow = {
    specFolder: string;
    serviceProductName?: string;
    baseUrl: string;
    controller: ServiceControllerLike;
    action: ServiceActionLike;
    fullPath: string;
};

export type InspectorEditorDataLayerSection =
    | 'entityTypes'
    | 'dataTables'
    | 'databaseViews'
    | 'storedProcedures';

export type InspectorDataLayerMergeKind = 'array-by-name' | 'whole-file';

/** متادیتای ادغام پیش‌نویس لایهٔ داده با سند کامل قبل از PUT سکشن ادیتور */
export type InspectorDataLayerBlockMeta = {
    section: InspectorEditorDataLayerSection;
    mergeKeys: string[];
    mergeKind: InspectorDataLayerMergeKind;
    storedProcedureFileName?: string;
};

/** هدف ذخیره روی فایل اسپک (هر بلوک دکمهٔ ذخیرهٔ جدا) */
export type InspectorSpecSaveDescriptor =
    | {
        kind: 'frontend-component';
        specFolder: string;
        pagePath: string;
        routePath: string;
        componentName: string;
    }
    | {
        kind: 'frontend-layout';
        specFolder: string;
        pagePath: string;
        routePath: string;
    }
    | { kind: 'form'; specFolder: string; formKey: string }
    | { kind: 'presentation'; specFolder: string; presentationKey: string }
    | {
        kind: 'editor-section';
        specFolder: string;
        section: InspectorEditorDataLayerSection;
        storedProcedureFileName?: string;
    }
    | {
        kind: 'service-action';
        targetSpecFolder: string;
        controllerName: string;
        actionName: string;
    };

export type InspectorSpecBlock = {
    id: string;
    title: string;
    body: string;
    status: 'ok' | 'error';
    error?: string;
    /** اگر ست باشد، ذخیره روی فایل import مربوط */
    save?: InspectorSpecSaveDescriptor;
    dataLayerMerge?: InspectorDataLayerBlockMeta;
};

/** گروه‌بندی بلوک‌ها در UI اینسپکتور (تب‌های فرانت / فرم / سرویس / …) */
export type InspectorSpecBlockCategory =
    | 'frontend'
    | 'forms'
    | 'presentation'
    | 'service'
    | 'entityTypes'
    | 'dataTables'
    | 'databaseViews'
    | 'storedProcedures';



export type ResolveHit =
    | { kind: 'action'; row: FlatActionRow }
    | {
        kind: 'controller';
        specFolder: string;
        serviceProductName?: string;
        controller: ServiceControllerLike;
    };


export type FormSectionLike = {
    id?: string;
    title?: string;
    submitService?: {
        name?: string;
        controller?: string;
        action?: string;
        method?: string;
        api?: string;
        query?: Record<string, string> | Array<{ name?: string; value?: string }>;
        requiredParamKeys?: string[];
    };
};



/**
 * ترتیب: ۱) meta کامپوننت ۲) اسپک فرم ۳) سرویس کامپوننت ۴) submitService هر سکشن
 * `catalog` در صورت null از سرور لود می‌شود (همهٔ پوشه‌های <SPEC_ROOT>).
 */
export type InspectorRouteContext = { pagePath: string; routePath: string };
