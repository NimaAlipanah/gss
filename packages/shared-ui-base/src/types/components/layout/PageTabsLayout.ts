import type { ReactNode, ReactElement } from 'react';

export type PageTabsRoute = {
    name?: string;
    path: string;
    title?: string | null;
    sort_order?: number;
    element?: ReactNode;
    tabView?: boolean;
    function_type?: string;
    allowed_roles?: string[];
    disabled?: boolean;
    meta?: {
        components?: {
            id: string;
            kind: string;
            name: string;
            label?: string;
            sort_order: number;
        }[];
    } | null;
};

export type PageTabsConfig = {
    name: string;
    disabled?: boolean;
    allowed_roles?: string[];
    showInMenu?: boolean;
    menu_icon?: string;
    path_pattern: string;
    title: string;
    description: string | null;
    sort_order: number;
    icon?: ReactNode;
    routes: PageTabsRoute[];
};

export type PageTabsLayoutProps = {
    page: PageTabsConfig;
    noAccessMessage?: ReactNode;
};

export type PageTabsRoutesProps = {
    pages: PageTabsConfig[];
    layout: ReactElement;
};
