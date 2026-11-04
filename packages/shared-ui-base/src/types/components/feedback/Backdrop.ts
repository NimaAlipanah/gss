import type { ReactNode } from 'react';
export interface BackdropProps {
    open: boolean;
    onClick?: () => void;
    invisible?: boolean;
    className?: string;
    children?: ReactNode;
}
