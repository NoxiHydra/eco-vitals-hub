import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { Json } from "@/integrations/supabase/types";

export interface ResponderEvent {
  id: string;
  code: string;
  device_id: string;
  source: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
  location_accuracy_m: number | null;
  location_label: string | null;
  health_snapshot: { [key: string]: Json | undefined };
  notes: string | null;
  simulated: boolean;
  created_at: string;
  updated_at: string;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function checkPassword(password: string): string | null {
  const expected = process.env["RESPONDER_CONSOLE_PASSWORD"];
  if (!expected) return "The responder console is not configured yet.";
  if (!constantTimeEqual(password, expected)) return "Incorrect password.";
  return null;
}

const PasswordInput = z.object({ password: z.string().min(1).max(200) });

export const responderSignIn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PasswordInput.parse(input))
  .handler(async ({ data }) => {
    // Small delay makes brute-forcing the console noticeably slower.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const error = checkPassword(data.password);
    return { ok: error === null, error };
  });

export const listResponderEvents = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PasswordInput.parse(input))
  .handler(async ({ data }) => {
    const authError = checkPassword(data.password);
    if (authError) return { events: [] as ResponderEvent[], error: authError };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("emergency_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error)
      return { events: [] as ResponderEvent[], error: "Could not load emergency records." };
    return { events: (rows ?? []) as unknown as ResponderEvent[], error: null as string | null };
  });

const UpdateInput = PasswordInput.extend({
  id: z.string().uuid(),
  status: z.enum(["active", "cancelled", "resolved", "false_alarm"]),
  notes: z.string().max(2000).optional(),
});

export const updateResponderEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => UpdateInput.parse(input))
  .handler(async ({ data }) => {
    const authError = checkPassword(data.password);
    if (authError) return { error: authError };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: Record<string, unknown> = { status: data.status };
    if (data.notes !== undefined) patch["notes"] = data.notes;

    const { error } = await supabaseAdmin
      .from("emergency_events")
      .update(patch as never)
      .eq("id", data.id);

    return { error: error ? "The record could not be updated." : null };
  });
