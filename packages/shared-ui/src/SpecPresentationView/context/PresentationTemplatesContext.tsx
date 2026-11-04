import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { PresentationNode } from '../presentationTypes';

export type PresentationTemplatesMap = ReadonlyMap<string, PresentationNode>;

const PresentationTemplatesContext = createContext<PresentationTemplatesMap | null>(null);

export function PresentationTemplatesProvider({
  templates,
  children,
}: {
  /** ریشهٔ هر الگو یک `PresentationNode` کامل با همان `id` که در `type: template` ارجاع داده می‌شود. */
  templates: readonly PresentationNode[] | undefined;
  children: ReactNode;
}) {
  const map = useMemo(() => {
    const list = templates ?? [];
    return new Map(list.map((t) => [t.id, t] as const));
  }, [templates]);

  return (
    <PresentationTemplatesContext.Provider value={map}>{children}</PresentationTemplatesContext.Provider>
  );
}

export function usePresentationTemplates(): PresentationTemplatesMap {
  const ctx = useContext(PresentationTemplatesContext);
  return ctx ?? new Map();
}
