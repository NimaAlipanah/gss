import type { ReactNode, ReactElement } from "react";

export interface AccordionItemProps {
    id: string;
    title: ReactNode;
    children: ReactNode;
    defaultExpanded?: boolean;
    disabled?: boolean;
}
export interface AccordionProps {
    allowMultiple?: boolean;
    children: ReactElement<AccordionItemProps> | ReactElement<AccordionItemProps>[];
    className?: string;
}