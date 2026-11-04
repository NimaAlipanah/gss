import { createContext, useContext, type ReactNode } from 'react';

const PresentationLinkBaseContext = createContext<string>('');

export function PresentationLinkBaseProvider({
  linkBasePath,
  children,
}: {
  /** معمولاً همان `base_url` فرانت‌اند از اسپک، مثل `/registration` */
  linkBasePath: string;
  children: ReactNode;
}) {
  const v = typeof linkBasePath === 'string' ? linkBasePath.trim().replace(/\/+$/, '') : '';
  return <PresentationLinkBaseContext.Provider value={v}>{children}</PresentationLinkBaseContext.Provider>;
}

export function usePresentationLinkBase(): string {
  return useContext(PresentationLinkBaseContext);
}
