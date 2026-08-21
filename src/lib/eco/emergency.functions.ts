import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  id: z.string().uuid(),
  deviceId: z.string().min(3).max(64),
  status: z.enum(["cancelled", "resolved", "false_alarm"]).optional(),
  notes: z.string().max(2000).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  location_accuracy_m: z.number().min(0).max(100000).nullable().optional(),
  location_label: z.string().max(200).nullable().optional(),
});

/**
 * Lets the device that created an alert update its own record. Normal users
 * have no read/update access to emergency_events, so this runs server-side and
 * scopes every update to the matching device id.
 */
export const updateOwnEmergency = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const { id, deviceId, ...patch } = data;
    const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
    if (entries.length === 0) return { error: null as string | null };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("emergency_events")
      .update(Object.fromEntries(entries) as never)
      .eq("id", id)
      .eq("device_id", deviceId);

    return { error: error ? "The record could not be updated." : null };
  });
