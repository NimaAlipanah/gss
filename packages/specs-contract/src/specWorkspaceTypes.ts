/**
 * آیتم `GET /specs/workspaces` — وقتی رجیستری/DB فعال است، از `index.json` یا `registry_json` همان
 * `categories`، `categoryTitles` و `specFolders` است؛ باید با دیتابیس و فایل روی دیسک یکسان بماند.
 */
export type SpecRegistrySpecFolder = {
  slug: string;
  title: string;
  category: string;
  settings?: {
    runtimeBackendAllowedDatabases?: string[];
    /** اگر ست شده باشد، فقط این دیتابیس‌های منطقی اجازهٔ مایگریشن/DDL از Runtime این پوشه را دارند (زیرمجموعهٔ runtimeBackendAllowedDatabases). */
    runtimeBackendMigrationAllowedDatabases?: string[];
  };
};

export type SpecWorkspaceItem = {
  index: number;
  path: string;
  label: string;
  categories?: string[];
  categoryTitles?: Record<string, string>;
  specFolders?: SpecRegistrySpecFolder[];
};
