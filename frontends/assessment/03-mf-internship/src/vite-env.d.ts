/// <reference types="vite/client" />

declare module 'react-simple-maps';

interface ImportMetaEnv {
  readonly VITE_SECTIONS_FILTER_DISABLED?: string;
  readonly VITE_FLOW_KEY?: string;
  readonly VITE_FILE_SERVER_BASE_URL?: string;
  readonly VITE_FILE_SERVER_USE_DEV_PROXY?: string;
  readonly VITE_FILE_UPLOAD_TARGET?: string;
  readonly VITE_FILE_UPLOAD_APP_FOLDER?: string;
  /** @deprecated use VITE_FILE_UPLOAD_APP_FOLDER */
  readonly VITE_FILE_UPLOAD_BUCKET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
