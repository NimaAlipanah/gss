/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ALLOW_DEMO_PERSONA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
