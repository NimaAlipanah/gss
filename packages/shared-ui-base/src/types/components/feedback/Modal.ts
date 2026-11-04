import { ReactNode } from "react";

export interface ModalProps {
    title: string;
    open: boolean;
    onClose: () => void;
    children: ReactNode;
    paperSx?: object;
}