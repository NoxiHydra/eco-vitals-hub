// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type Plugin } from "vite";

/**
 * Exposes the browser-safe Supabase settings to client code. Only the project URL
 * and publishable key are inlined — never the service role key or any other server
 * secret. Auth redirect URLs live in src/lib/site.ts and are not env-overridable.
 */
function publicSupabaseEnvPlugin(): Plugin {
  return {
    name: "aurollis:public-supabase-env",
    config(_config, { mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      const url =
        env["VITE_SUPABASE_URL"] || env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"] || "";
      const publishableKey =
        env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
        env["SUPABASE_PUBLISHABLE_KEY"] ||
        env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
        env["SUPABASE_ANON_KEY"] ||
        env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ||
        "";
      // Stable per-deployment id used by the in-app updater. Both the client and
      // SSR bundles see the same value, and a new deploy changes it so open
      // sessions know to refresh themselves.
      const deploymentId = env["VERCEL_GIT_COMMIT_SHA"] || env["VERCEL_DEPLOYMENT_ID"] || "";
      const buildId = mode === "development" ? "dev" : deploymentId || "local";
      return {
        define: {
          "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
          "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publishableKey),
          __APP_BUILD_ID__: JSON.stringify(buildId),
        },
      };
    },
  };
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [publicSupabaseEnvPlugin()],
    server: {
      // Allow the sandboxed preview hosts used by the development environment.
      allowedHosts: true,
    },
  },
});
