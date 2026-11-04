import { createContext, useContext, type ReactNode } from 'react';

export type PresentationValuesContextValue = {
  values: Record<string, unknown>;
};

const PresentationValuesContext = createContext<PresentationValuesContextValue | null>(null);

export function PresentationValuesProvider({
  values,
  children,
}: {
  values: Record<string, unknown>;
  children: ReactNode;
}) {
  return (
    <PresentationValuesContext.Provider value={{ values }}>{children}</PresentationValuesContext.Provider>
  );
}

export function usePresentationValues(): PresentationValuesContextValue {
  const ctx = useContext(PresentationValuesContext);
  if (!ctx) {
    throw new Error('usePresentationValues must be used within PresentationValuesProvider');
  }
  return ctx;
}
