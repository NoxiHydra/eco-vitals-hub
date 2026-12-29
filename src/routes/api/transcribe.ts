import { createFileRoute } from "@tanstack/react-router";

import { TranscriptionError, transcribeAudio } from "@/lib/eco/transcription.server";

/** ~25s of opus audio is well under 1 MB; 10 MB is a generous hard cap. */
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

function json(payload: unknown, status = 200): Response {
  return Response.json(payload, { status });
}

/**
 * POST /api/transcribe — accepts one short microphone recording as
 * multipart form data (`audio` file field, optional `language` string) and
 * returns `{ transcript }`. Audio is never stored or logged.
 */
export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return json({ error: "Expected audio upload as form data." }, 400);
        }

        const audio = form.get("audio");
        if (!(audio instanceof Blob) || audio.size === 0) {
          return json({ error: "No audio was received." }, 400);
        }
        if (!audio.type.startsWith("audio/")) {
          return json({ error: "The uploaded file is not audio." }, 400);
        }
        if (audio.size > MAX_AUDIO_BYTES) {
          return json({ error: "The recording is too long. Please keep it short." }, 413);
        }

        const rawLanguage = form.get("language");
        const language =
          typeof rawLanguage === "string" && /^[a-z]{2}(-[A-Za-z]{2})?$/.test(rawLanguage)
            ? rawLanguage
            : "en";

        try {
          const transcript = await transcribeAudio({ audio, language });
          // An empty transcript is a normal "couldn't understand" outcome,
          // not a server error — the client asks the user to retry.
          return json({ transcript });
        } catch (error) {
          if (error instanceof TranscriptionError) {
            switch (error.code) {
              case "not-configured":
                return json(
                  { error: "Voice transcription is not configured yet.", code: "not-configured" },
                  503,
                );
              case "invalid-audio":
                return json({ transcript: "" });
              case "rate-limited": {
                const retryAfterMs = error.retryAfterMs ?? 15_000;
                return Response.json(
                  {
                    error: "Voice is busy right now — trying again in a moment.",
                    code: "rate-limited",
                    retryAfterMs,
                  },
                  {
                    status: 429,
                    headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) },
                  },
                );
              }
              case "provider-auth":
                return json(
                  { error: "Voice transcription is unavailable right now.", code: "failed" },
                  502,
                );
              default:
                return json(
                  {
                    error: "Voice transcription couldn't connect. Please check your connection.",
                    code: "failed",
                  },
                  502,
                );
            }
          }
          console.error("[stt] unexpected transcription failure:", error);
          return json(
            {
              error: "Voice transcription couldn't connect. Please check your connection.",
              code: "failed",
            },
            502,
          );
        }
      },
    },
  },
});
