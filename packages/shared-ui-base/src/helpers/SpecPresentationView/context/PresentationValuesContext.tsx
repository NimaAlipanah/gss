import { createContext, useContext, type ReactNode } from 'react';
import type { PresentationValuesContextValue } from '@integrated-systems/shared-ui-base';

const PresentationValuesContext = createContext<PresentationValuesContextValue | null>(null);

export function PresentationValuesProvider({
  values,
  usePersianDigits = false,
  children,
}: {
  values: Record<string, unknown>;
  usePersianDigits?: boolean;
  children: ReactNode;
}) {
  return (
    <PresentationValuesContext.Provider value={{ values, usePersianDigits }}>
      {children}
    </PresentationValuesContext.Provider>
  );
}

export function usePresentationValues(): PresentationValuesContextValue {
  const ctx = useContext(PresentationValuesContext);
  if (!ctx) {
    throw new Error('usePresentationValues must be used within PresentationValuesProvider');
  }
  return ctx;
}
