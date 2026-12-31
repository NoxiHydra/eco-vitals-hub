/// <reference types="vite/client" />

/** Injected by vite.config.ts: sha or deployment id of this build. */
declare const __APP_BUILD_ID__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}
