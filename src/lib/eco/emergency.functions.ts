import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { Json } from "@/integrations/supabase/types";

import type { EmergencyRecord } from "./emergency";

const HEALTH_SNAPSHOT_MAX_BYTES = 8000;

/** JSON object shape required for server function payloads. */
type JsonObject = { [key: string]: Json | undefined };

export type EmergencyEventRow = Omit<EmergencyRecord, "health_snapshot"> & {
  health_snapshot: JsonObject;
};

const CreateInput = z
  .object({
    deviceId: z.string().min(3).max(64),
    source: z.enum(["voice", "manual", "watch", "handsfree"]),
    simulated: z.boolean(),
    notes: z.string().max(2000).optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    locationAccuracyM: z.number().min(0).max(100000).nullable().optional(),
    locationLabel: z.string().max(200).nullable().optional(),
    healthSnapshot: z.record(z.unknown()),
  })
  .superRefine((value, ctx) => {
    const hasLatitude = typeof value.latitude === "number";
    const hasLongitude = typeof value.longitude === "number";
    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["longitude"],
        message: "Latitude and longitude must be sent together.",
      });
    }
    if (JSON.stringify(value.healthSnapshot).length > HEALTH_SNAPSHOT_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["healthSnapshot"],
        message: "Health snapshot is too large.",
      });
    }
  });

const UpdateInput = z.object({
  id: z.string().uuid(),
  deviceId: z.string().min(3).max(64),
  status: z.enum(["cancelled", "resolved", "false_alarm"]).optional(),
  notes: z.string().max(2000).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  location_accuracy_m: z.number().min(0).max(100000).nullable().optional(),
  location_label: z.string().max(200).nullable().optional(),
});

function makeEmergencyCode(): string {
  return `EV-${new Date().toISOString().slice(5, 10).replace("-", "")}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

/**
 * Creates an alert record. Normal clients have no write access to
 * emergency_events, so the insert runs server-side with server-generated
 * id/code/status, and the response is limited to the created row.
 */
export const createEmergency = createServerFn({ method: "POST" })
  .validator((input: unknown) => CreateInput.parse(input))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row, error } = await supabaseAdmin
        .from("emergency_events")
        .insert({
          code: makeEmergencyCode(),
          device_id: data.deviceId,
          source: data.source,
          status: "active",
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          location_accuracy_m: data.locationAccuracyM ?? null,
          location_label: data.locationLabel ?? null,
          health_snapshot: data.healthSnapshot as unknown as JsonObject,
          notes: data.notes ?? null,
          simulated: data.simulated,
        })
        .select()
        .single();

      if (error) {
        return {
          record: null as EmergencyEventRow | null,
          error: "The emergency record could not be saved." as string | null,
        };
      }
      return { record: row as unknown as EmergencyEventRow, error: null as string | null };
    } catch {
      return {
        record: null as EmergencyEventRow | null,
        error: "The emergency record could not be saved." as string | null,
      };
    }
  });

/**
 * Lets the device that created an alert update its own record. Normal users
 * have no read/update access to emergency_events, so this runs server-side and
 * scopes every update to the matching device id.
 */
export const updateOwnEmergency = createServerFn({ method: "POST" })
  .validator((input: unknown) => UpdateInput.parse(input))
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
