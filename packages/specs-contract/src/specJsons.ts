
/** همان شکل دادهٔ `GET .../editor` که برای بستهٔ JSON لازم است (بدون schemas متا). */
export type SpecEditorJsonBundleSource = {
    specFolder: string;
    product: unknown;
    frontend: unknown;
    frontendSkin?: unknown;
    service: unknown;
    databases?: unknown;
    dataTables: unknown;
    databaseViews?: unknown;
    storedProcedures?: unknown;
    entityTypes: unknown;
    migrations: string;
    forms: Array<{ fileName: string; content: unknown }>;
    flows?: Array<{ fileName: string; content: unknown }>;
    presentations?: Array<{ fileName: string; content: unknown }>;
    storedProceduresFiles?: Array<{ fileName: string; content: unknown }>;
  };
  
  export type SpecJsonBundleSelection = {
    product: boolean;
    frontend: boolean;
    frontendSkin: boolean;
    service: boolean;
    databases: boolean;
    dataTables: boolean;
    databaseViews: boolean;
    storedProcedures: boolean;
    entityTypes: boolean;
    forms: boolean;
    flows: boolean;
    presentations: boolean;
    migrations: boolean;
  };