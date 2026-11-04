import type { PageTabsRoute, PresentationSpec } from '@integrated-systems/shared-ui-base';
import type { SpecComponent, RuntimeFormSpec, SpecTablePaginationConfig } from './specRuntimeTypes';
import type { ServiceImportItem } from './serviceTypes';


export type RuntimePresentationSpec = PresentationSpec;
export type RuntimeDataSourceMode = 'mock' | 'live';

export type SpecComponentBlockContext = {
    filterText: string;
    onFilterTextChange: (value: string) => void;
    allRoutes: PageTabsRoute[];
    activeTabs: Record<string, string>;
    onActiveTabsChange: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
    rowsForComponent: (component: SpecComponent) => Array<Record<string, unknown>>;
    /** ردیف component-data بدون guard بارگذاری — برای merge داشبورد مشترک */
    getLiveRowByComponentName?: (componentName: string) => Record<string, unknown> | undefined;
    isLiveListLoading: (component: SpecComponent) => boolean;
    tablePaginationFor: (component: SpecComponent) => SpecTablePaginationConfig | null;
    appliedAdvanceSearchFor: (component: SpecComponent) => Record<string, string> | undefined;
    onTableAdvanceSearchApply: (componentName: string, values: Record<string, string>) => void;
    appliedComplexSearchFor: (component: SpecComponent) => string | undefined;
    onTableComplexSearchApply: (componentName: string, query: string) => void;
    formSpecsByKey: Record<string, RuntimeFormSpec>;
    formSpecErrorsByKey: Record<string, string>;
    loadingFormSpecKeys: Record<string, boolean>;
    presentationSpecsByKey: Record<string, RuntimePresentationSpec>;
    presentationSpecErrorsByKey: Record<string, string>;
    loadingPresentationSpecKeys: Record<string, boolean>;
    specFolder: string;
    specsWorkspaceIndex?: number;
    runtimeDataSourceMode: RuntimeDataSourceMode;
    onLiveFormSubmitSuccess: () => void;
    serviceImports: ServiceImportItem[];
    /** سرویس‌های سایر پوشه‌های اسپک برای حل name+controller+action */
    crossFolderServiceImports?: ServiceImportItem[] | null;
    /** `base_url` فرانت‌اند — برای `SpecPresentationView.linkBasePath` */
    frontendLinkBasePath?: string;
    onPresentationLiveFilterCommit?: (componentName: string, patch: Record<string, string>) => void;
    /** نقش IAM انتخاب‌شده در نشست — برای flow-inbox / flow-outbox / flow-my-requests */
    sessionIamActiveRole: string | null | undefined;
    sessionUserId: string | undefined;
    /** پارامترهای مسیر فعلی (مثلاً instanceId در ویزارد) */
    routeParams?: Record<string, string | undefined>;
    /** مسیر الگوی صفحه برای card-grid و route actions */
    pagePath?: string;
    /** مقادیر ثابت/نشست برای placeholderهای presentation (مثلاً نام والد) */
    presentationContextValues?: Record<string, unknown>;
    /** از `route.meta.presentationRowEnrichment` — enrichment دادهٔ API برای presentation */
    presentationRowEnrichment?: Record<string, unknown>;
    /** از `route.meta.sharedPresentationLiveFilterComponent` — فیلتر مشترک صفحه */
    sharedPresentationLiveFilterComponent?: string;
    /** از `route.meta.sharedDashboardDataComponent` — یک fetch مشترک برای همه presentationهای داشبورد */
    sharedDashboardDataComponent?: string;
    /** state فیلترهای لایو presentation — keyed by component name */
    presentationLiveFilters?: Record<string, Record<string, string>>;
    /** از `route.meta.provinceMapAnalyticsComponent` — binding fetch analytics نقشهٔ استان */
    provinceMapAnalyticsComponent?: string;
    /** از `route.meta.territoryTreeLazyFetch` — binding lazy fetch مدارس درخت territory */
    territoryTreeLazyFetch?: {
        casesSchoolsComponent?: string;
        capacitySchoolsComponent?: string;
    };
    /** از `route.meta.territoryBreakdownLazyFetch` — binding lazy fetch منطقه/مدرسه نمودار تحلیلی */
    territoryBreakdownLazyFetch?: {
        ownerComponent?: string;
        regionsComponent?: string;
        schoolsComponent?: string;
    };
    /** از `route.meta.lazySelectOptionsFetch` — بارگذاری تنبل گزینه‌های select از component-data */
    lazySelectOptionsFetch?: {
        ownerComponent?: string;
        dataComponent?: string;
        optionsPath?: string;
        loadingPresentationPath?: string;
        filters?: Array<{ query: string; from: string }>;
        requireFilter?: string;
        rowMap?: {
            valueField: string;
            labelField: string;
            valueFrom: string[];
            labelFrom: string[];
            secondaryFrom?: string[];
        };
    };
    /** کامپوننت‌های همان مسیر — برای resolve service binding lazy fetch */
    routeComponents?: SpecComponent[];
    /** از `route.meta.presentationActions` — handlerهای دکمهٔ icon-button */
    presentationActions?: Record<string, unknown>;
    onPresentationActionError?: (message: string) => void;
    sessionOrgPath?: string | null;
};

