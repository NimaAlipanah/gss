import type { ReactNode } from "react";
import type { ComponentAccessSpec } from "../../aligned/componentAccessSpec";

export interface DataGridColumn<T> {
    key: string;
    label: string;
    headerRender?: ReactNode;
    render?: (row: T, index: number) => ReactNode;
    headerClassName?: string;
    cellClassName?: string;
    cellSx?: object;
    bold?: boolean;
    width?: number;
}
export interface DataGridProps<T> {
    columns: DataGridColumn<T>[];
    data: T[];
    keyExtractor: (row: T) => string | number;
    actions?: (row: T) => ReactNode;
    onDetailClick?: (row: T) => void;
    detailColumnKey?: string;
    wrapperClassName?: string;
    componentAccess?: ComponentAccessSpec;
    componentAccessDenied?: 'hide' | 'disable';
}