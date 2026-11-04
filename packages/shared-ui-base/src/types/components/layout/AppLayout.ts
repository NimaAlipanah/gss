import type { ReactNode } from "react";
import type { PageTabsConfig } from "./PageTabsLayout";

export interface AppLayoutNavItem {
    path: string;
    label: string;
    icon: ReactNode;
  }
  export interface AppLayoutProps {
    title: string;
    navItems?: PageTabsConfig[];
    headerRightElement?: ReactNode;
    sidebarPosition?: 'left' | 'right';
    sidebarWidth?: number;
    sidebarCollapsible?: boolean;
    titleTo?: string;
    children: ReactNode;
  }