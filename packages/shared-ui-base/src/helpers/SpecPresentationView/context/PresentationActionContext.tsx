import { createContext, useContext, type ReactNode } from 'react';
import type { PresentationActionHandler } from '../../../types/specs/presentationTypes';

const PresentationActionContext = createContext<PresentationActionHandler | null>(null);

export function PresentationActionProvider(props: {
  handler: PresentationActionHandler | null | undefined;
  children: ReactNode;
}) {
  return (
    <PresentationActionContext.Provider value={props.handler ?? null}>
      {props.children}
    </PresentationActionContext.Provider>
  );
}

export function usePresentationAction(): PresentationActionHandler | null {
  return useContext(PresentationActionContext);
}
