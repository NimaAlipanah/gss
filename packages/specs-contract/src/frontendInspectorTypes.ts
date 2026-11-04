import type { SpecComponent, SpecRouteLayout } from './specRuntimeTypes';

export type DialogMainTab =
  | 'issues'
  | 'frontend'
  | 'forms'
  | 'presentation'
  | 'service'
  | 'entityTypes'
  | 'dataTables'
  | 'databaseViews'
  | 'storedProcedures';

export type InspectorJsonFormMode = 'form' | 'json' | 'schema' | 'history';

export type SpecInspectorJsonSelection =
  | { kind: 'layout'; payload: SpecRouteLayout }
  | { kind: 'component'; payload: SpecComponent };

export type PersistedInspectorSelectionRef =
  | { kind: 'layout' }
  | { kind: 'component'; id: string | null; name: string };

export type PersistedInspectorSessionV1 = {
  v: 1;
  routePath: string;
  specFolder: string;
  panelOpen: boolean;
  jsonDialogOpen: boolean;
  dialogMainTab: DialogMainTab;
  selectionRef: PersistedInspectorSelectionRef | null;
  /** فرم ساختاری در برابر JSON — یکسان برای همهٔ تب‌های محتوا */
  dialogBodyViewMode: InspectorJsonFormMode;
};

export type FrontendInspectorProps = {
  /** اگر false باشد رندر نمی‌کند */
  enabled?: boolean;
};
