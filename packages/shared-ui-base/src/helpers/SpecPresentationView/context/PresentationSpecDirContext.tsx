import { createContext, useContext, type ReactNode } from 'react';

const PresentationSpecDirContext = createContext<'ltr' | 'rtl'>('rtl');

export function PresentationSpecDirProvider({
  dir,
  children,
}: {
  dir: 'ltr' | 'rtl';
  children: ReactNode;
}) {
  return <PresentationSpecDirContext.Provider value={dir}>{children}</PresentationSpecDirContext.Provider>;
}

/** جهت متن/فلکس مطابق `settings.dir` اسپک؛ پیش‌فرض rtl. */
export function usePresentationSpecDir(): 'ltr' | 'rtl' {
  return useContext(PresentationSpecDirContext);
}
