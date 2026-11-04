import { createContext, useContext, type ReactNode } from 'react';
import type { ProductRoleTitleEntry } from '../../types';

const ShellProductRolesContext = createContext<ProductRoleTitleEntry[]>([]);

export function ShellProductRolesProvider({
  value,
  children,
}: {
  value: ProductRoleTitleEntry[];
  children: ReactNode;
}) {
  return (
    <ShellProductRolesContext.Provider value={value}>{children}</ShellProductRolesContext.Provider>
  );
}

export function useShellProductRoles(): ProductRoleTitleEntry[] {
  return useContext(ShellProductRolesContext);
}
