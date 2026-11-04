import type { ReactNode } from 'react';
import type { PageTabsConfig } from '../components/layout';
import type { PresentationSpec } from '../specs/presentationTypes';

export type RouteAccessRule = {
  sectionPath?: string;
  anyOfRoles?: string[];
};

export type DefaultIndexRedirectProps = {
  fallbackIfEmptyNav?: string;
};

export interface AuthGuardProps {
  loginHref: string;
  navItems?: PageTabsConfig[];
  loginMessage?: string;
  env: {
    APP_BASENAME: string;
    SECTIONS_FILTER_DISABLED: boolean;
    APP_NAME: string;
    API_SSO: string;
  };
  children: ReactNode;
}

export interface VisibleSection {
  path_full: string;
  section_key: string;
  allowed_roles: string[];
}

export type AccessObjectUser = {
  id: string;
  username: string;
  roles: string[];
  displayName?: string;
  orgPath: string[];
  activeRole: string | null;
};

export type AppRolePresentation = {
  id?: string | number;
  name: string;
  title?: string | null;
  description?: string | null;
};

export interface AccessObject {
  user: AccessObjectUser | null;
  appRoles: AppRolePresentation[];
  sections: VisibleSection[];
  appName: string;
  apiBase: string;
  hasSectionAccess: (spaPath: string) => boolean;
  hasComponentAccess: (routeSpaPath: string, componentTechnicalName: string) => boolean;
  hasSectionKeyAccess: (sectionKey: string) => boolean;
  hasAnySectionAccess: (spaPaths: string[]) => boolean;
  navItems: PageTabsConfig[];
  refreshSession: () => Promise<void>;
}

export interface LoginRequiredPageProps {
  loginHref: string;
  message?: string;
}

export interface ForbiddenPageProps {
  /** متن توضیح — پیش‌فرض: دسترسی غیرمجاز */
  message?: string;
  /** عنوان کوتاه */
  title?: string;
  /** مسیر بازگشت (معمولاً `/` یا اولین صفحهٔ مجاز) */
  homeHref?: string;
}

export interface NotFoundPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export interface HttpErrorPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export interface UserInfo {
  id: number;
  username: string;
  displayName?: string;
  roles?: string[];
}

/** از اسپک محصول (`products[0].roles`)؛ اولویت نمایش عنوان نسبت به عنوان خالی SSO. */
export type ProductRoleTitleEntry = {
  notation: string;
  title: string;
};

export interface UserMenuProps {
  apiBase: string;
  loginRedirectUrl: string;
  /**
   * نام آیکن Material برای دکمهٔ باز کردن منو (مثل `person`، `account_circle`).
   * وقتی خالی است از آیکن پیش‌فرض کیت استفاده می‌شود.
   */
  menuButtonIcon?: string;
  /**
   * اگر کیت `SpecPresentationView` به کارخانه تزریق کرده باشد: بدنهٔ منو از این اسپک رندر می‌شود
   * (نودهای `shell-menu` / `shell-user-menu-*`)؛ نام/نقش‌ها همچنان از `useAuth` / `UserMenuShellProvider` خوانده می‌شوند.
   */
  menuPresentationSpec?: PresentationSpec | null;
  /** در رانتایم دمو: از پاسخ `GET /specs/:folder`؛ اگر خالی باشد فقط SSO `app-roles` استفاده می‌شود */
  productRoles?: ProductRoleTitleEntry[] | null;
  /** path → name از base-entity برای زیرنویس نقش‌ها در منو */
  organNameByPath?: Record<string, string> | null;
}

export type ThemeMode = 'light' | 'dark';

export interface ThemeContextValue {
  mode: ThemeMode;
  toggleMode: () => void;
}

export interface ThemeProviderProps {
  children: ReactNode;
  storageKey?: string;
  defaultMode?: ThemeMode;
}
