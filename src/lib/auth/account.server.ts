import { getRequest } from "@tanstack/react-start/server";

/**
 * Verifies the bearer token the Supabase auth middleware attaches to server
 * function requests and returns the authenticated user id, or null.
 */
export async function requireRequestUserId(): Promise<string | null> {
  const header = getRequest()?.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;

  const token = header.slice("Bearer ".length).trim();
  // Supabase API keys are opaque strings; access tokens are three-part JWTs.
  if (!token || token.split(".").length !== 3) return null;

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) return null;
    return data.user.id;
  } catch (error) {
    console.error("[v0] request user verification failed", error);
    return null;
  }
}

export const SESSION_EXPIRED_MESSAGE = "Your session expired. Sign in again and retry.";
