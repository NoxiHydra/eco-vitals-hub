import { createFileRoute } from "@tanstack/react-router";

/**
 * GET /api/version — reports the build id of the deployment currently serving
 * requests. The client compares it with the id it was rendered with and
 * refreshes itself when a newer deployment is live. Never cached.
 */
export const Route = createFileRoute("/api/version")({
  server: {
    handlers: {
      GET: () => {
        const runtimeId =
          process.env["VERCEL_GIT_COMMIT_SHA"] || process.env["VERCEL_DEPLOYMENT_ID"];
        const version =
          runtimeId || (typeof __APP_BUILD_ID__ === "string" ? __APP_BUILD_ID__ : "local");
        return Response.json(
          { version },
          {
            headers: {
              "Cache-Control": "no-store, max-age=0",
              "CDN-Cache-Control": "no-store",
              "Vercel-CDN-Cache-Control": "no-store",
            },
          },
        );
      },
    },
  },
});
