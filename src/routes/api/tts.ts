import { createFileRoute } from "@tanstack/react-router";

import { describeSpeechFailure, getVoiceCatalog, synthesizeSpeech } from "@/lib/eco/speech.server";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/**
 * /api/tts — voice catalog (GET) and real text-to-speech synthesis (POST)
 * backed by the Kokoro-compatible voice server configured on the server.
 *
 * GET                 → { configured, voices, languages, message? }
 * POST { text, voice, speed } → audio/mpeg bytes, or { error, code }
 */
export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const refresh = new URL(request.url).searchParams.get("refresh") === "1";
        try {
          const catalog = await getVoiceCatalog({ refresh });
          return Response.json(catalog, { headers: NO_STORE });
        } catch (error) {
          const failure = describeSpeechFailure(error);
          console.error("[tts] voice catalog failed:", failure.code);
          return Response.json(
            {
              configured: true,
              voices: [],
              languages: [],
              error: failure.message,
              code: failure.code,
            },
            { status: failure.status, headers: NO_STORE },
          );
        }
      },

      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          payload = null;
        }
        const body = (typeof payload === "object" && payload !== null ? payload : {}) as Record<
          string,
          unknown
        >;

        try {
          const { audio, contentType } = await synthesizeSpeech({
            text: body["text"],
            voice: body["voice"],
            speed: body["speed"],
          });
          return new Response(audio, {
            headers: {
              "Content-Type": contentType,
              "X-Content-Type-Options": "nosniff",
              ...NO_STORE,
            },
          });
        } catch (error) {
          const failure = describeSpeechFailure(error);
          if (failure.code === "provider-error") {
            console.error(
              "[tts] synthesis failed:",
              error instanceof Error ? error.message : error,
            );
          }
          const headers: Record<string, string> = { ...NO_STORE };
          if (failure.status === 429) headers["Retry-After"] = "3";
          return Response.json(
            { error: failure.message, code: failure.code },
            { status: failure.status, headers },
          );
        }
      },
    },
  },
});
