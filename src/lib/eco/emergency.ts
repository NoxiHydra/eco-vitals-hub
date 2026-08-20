import { supabase } from "@/integrations/supabase/client";

export type EmergencySource = "voice" | "manual" | "watch";
export type EmergencyStatus = "active" | "cancelled" | "resolved" | "false_alarm";

export interface EmergencyRecord {
  id: string;
  code: string;
  device_id: string;
  source: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
  location_accuracy_m: number | null;
  location_label: string | null;
  health_snapshot: Record<string, unknown>;
  notes: string | null;
  simulated: boolean;
  created_at: string;
  updated_at: string;
}

const DEVICE_KEY = "ecovitals:deviceId";

/** Stable per-browser device id (no account needed for the prototype). */
export function getDeviceId(): string {
  if (typeof localStorage === "undefined") return "unknown-device";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `dev-${crypto.randomUUID().slice(0, 8)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function makeEmergencyCode(): string {
  return `EV-${new Date().toISOString().slice(5, 10).replace("-", "")}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

export interface GeoFix {
  lat: number;
  lon: number;
  accuracy: number;
  label: string;
}

/** Asks the browser for a single position fix. Never throws. */
export function requestLocation(): Promise<
  { ok: true; fix: GeoFix } | { ok: false; reason: string }
> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ ok: false, reason: "Location is not available on this device." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        resolve({
          ok: true,
          fix: {
            lat: latitude,
            lon: longitude,
            accuracy,
            label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)} (±${Math.round(accuracy)} m)`,
          },
        });
      },
      (err) =>
        resolve({
          ok: false,
          reason:
            err.code === err.PERMISSION_DENIED
              ? "Location permission denied — the record is saved without a location."
              : "Location could not be determined right now.",
        }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  });
}

export async function createEmergencyRecord(input: {
  source: EmergencySource;
  fix: GeoFix | null;
  healthSnapshot: Record<string, unknown>;
  notes?: string | undefined;
  simulated: boolean;
}): Promise<{ record: EmergencyRecord | null; error: string | null }> {
  const { data, error } = await supabase
    .from("emergency_events")
    .insert({
      code: makeEmergencyCode(),
      device_id: getDeviceId(),
      source: input.source,
      status: "active",
      latitude: input.fix?.lat ?? null,
      longitude: input.fix?.lon ?? null,
      location_accuracy_m: input.fix?.accuracy ?? null,
      location_label: input.fix?.label ?? null,
      health_snapshot: input.healthSnapshot as never,
      notes: input.notes ?? null,
      simulated: input.simulated,
    })
    .select()
    .single();

  if (error) return { record: null, error: error.message };
  return { record: data as unknown as EmergencyRecord, error: null };
}

export async function updateEmergencyRecord(
  id: string,
  patch: Partial<Pick<EmergencyRecord, "status" | "notes">> & {
    latitude?: number | null;
    longitude?: number | null;
    location_accuracy_m?: number | null;
    location_label?: string | null;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("emergency_events").update(patch).eq("id", id);
  return { error: error ? error.message : null };
}

export async function listEmergencyRecords(limit = 50): Promise<{
  records: EmergencyRecord[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("emergency_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { records: [], error: error.message };
  return { records: (data ?? []) as unknown as EmergencyRecord[], error: null };
}