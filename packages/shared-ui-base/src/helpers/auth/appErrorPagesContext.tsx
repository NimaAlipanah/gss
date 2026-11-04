import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { ForbiddenPageProps, HttpErrorPageProps, NotFoundPageProps } from '../../types';

export type AppErrorPagesContextValue = {
  ForbiddenPage: ComponentType<ForbiddenPageProps>;
  NotFoundPage: ComponentType<NotFoundPageProps>;
  InternalServerErrorPage?: ComponentType<HttpErrorPageProps>;
  BadGatewayPage?: ComponentType<HttpErrorPageProps>;
  ServiceUnavailablePage?: ComponentType<HttpErrorPageProps>;
  GatewayTimeoutPage?: ComponentType<HttpErrorPageProps>;
};

const AppErrorPagesContext = createContext<AppErrorPagesContextValue | null>(null);

export function AppErrorPagesProvider({
  value,
  children,
}: {
  value: AppErrorPagesContextValue;
  children: ReactNode;
}) {
  return <AppErrorPagesContext.Provider value={value}>{children}</AppErrorPagesContext.Provider>;
}

export function useAppErrorPages(): AppErrorPagesContextValue {
  const ctx = useContext(AppErrorPagesContext);
  if (!ctx) {
    throw new Error('useAppErrorPages requires AppErrorPagesProvider');
  }
  return ctx;
}

export function useOptionalAppErrorPages(): AppErrorPagesContextValue | null {
  return useContext(AppErrorPagesContext);
}
