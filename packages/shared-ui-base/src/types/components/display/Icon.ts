import { ReactNode } from "react";

export interface IconProps {
    name: string;
    className?: string;
    fontSize?: number;
    color?: string;
  }
  export interface IconButtonLinkProps {
    to: string;
    children: ReactNode;
    className?: string;
    title?: string;
    'aria-label'?: string;
  }
  export interface ActionButtonProps {
    icon: string;
    label: string;
    showLabel?: boolean;
    onClick?: () => void;
    to?: string;
    variant?: 'default' | 'danger';
    className?: string;
  }