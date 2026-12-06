/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_LOCAL?: string;
  readonly VITE_LOCAL_API_URL?: string;
  readonly VITE_DEPLOY_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
