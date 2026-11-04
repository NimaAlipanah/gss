import { createContext, useContext, type ReactNode } from 'react';

export type UserMenuShellRoleItem = {
  notation: string;
  /** عنوان نمایشی از محصول / app-roles؛ در غیر این صورت در UI با `formatRoleLabel` ساخته می‌شود */
  title: string;
  /** نام سازمان/مدرسه (بخش بعد از `@`) — اگر خالی باشد secondary از notation ساخته می‌شود */
  subtitle?: string;
  isActive: boolean;
};

/** مقادیر زندهٔ منوی کاربر؛ پرزنتیشن فقط چیدمان است، داده از همین کانتکست خوانده می‌شود. */
export type UserMenuShellContextValue = {
  displayName: string;
  username: string;
  roles: string[];
  /**
   * برای `shell-user-menu-roles`: همان نقش‌های `roles` با عنوان نمایشی (از اسپک محصول / app-roles).
   * اگر خالی باشد از `roles` + `formatRoleLabel` استفاده می‌شود.
   */
  roleItems: UserMenuShellRoleItem[];
  activeRole: string | null | undefined;
  switchingRole: boolean;
  onSelectRole: (role: string) => void;
  onLogout: () => void;
};

const UserMenuShellContext = createContext<UserMenuShellContextValue | null>(null);

export function UserMenuShellProvider({
  value,
  children,
}: {
  value: UserMenuShellContextValue;
  children: ReactNode;
}) {
  return <UserMenuShellContext.Provider value={value}>{children}</UserMenuShellContext.Provider>;
}

export function useUserMenuShellOptional(): UserMenuShellContextValue | null {
  return useContext(UserMenuShellContext);
}
