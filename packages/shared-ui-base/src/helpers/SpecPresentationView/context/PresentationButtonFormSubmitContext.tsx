import { createContext, useContext, type ReactNode } from 'react';
import type { PresentationButtonFormSubmitHandler } from '@integrated-systems/shared-ui-base';

const PresentationButtonFormSubmitContext = createContext<PresentationButtonFormSubmitHandler | null>(null);

export function PresentationButtonFormSubmitProvider(props: {
  handler: PresentationButtonFormSubmitHandler | null | undefined;
  children: ReactNode;
}) {
  return (
    <PresentationButtonFormSubmitContext.Provider value={props.handler ?? null}>
      {props.children}
    </PresentationButtonFormSubmitContext.Provider>
  );
}

export function usePresentationButtonFormSubmit(): PresentationButtonFormSubmitHandler | null {
  return useContext(PresentationButtonFormSubmitContext);
}
