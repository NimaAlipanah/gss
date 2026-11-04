
/** یک آیتم از `service.services` در import محصول — برای حل `controller` + `action` به مسیر HTTP. */
export type ServiceImportItem = {
    name?: string;
    base_url?: string;
    controllers?: Array<{
      name?: string;
      path?: string;
      actions?: Array<{ name?: string; method?: string; path?: string }>;
    }>;
  };