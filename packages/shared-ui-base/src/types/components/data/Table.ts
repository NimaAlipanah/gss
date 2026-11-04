import { ReactNode } from "react";

export interface TableProps {
    header: ReactNode;
    children: ReactNode;
    className?: string;
    wrapperClassName?: string;
}


export interface TableHeaderCellProps {
    children: ReactNode;
    className?: string;
    sx?: object;
}


export interface TableRowProps {
    children: ReactNode;
    className?: string;
}


export interface TableCellProps {
    children: ReactNode;
    className?: string;
    sx?: object;
}

export type BooleanCellTextKind = 'boolean_active' | 'boolean_yes_no';
