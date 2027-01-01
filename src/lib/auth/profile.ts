import { supabase } from "@/integrations/supabase/client";
import {
  asSurface,
  asTheme,
  asWallpaper,
  type Surface,
  type Theme,
  type Wallpaper,
} from "@/lib/eco/appearance";
import {
  asVoiceSettings,
  sanitizeVoiceSettings,
  type VoiceSettings,
} from "@/lib/eco/speech-settings";

export interface Profile {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  theme: Theme | null;
  surfaceStyle: Surface | null;
  wallpaper: Wallpaper | null;
  voiceSettings: VoiceSettings | null;
  createdAt: string | null;
}

export interface ProfilePatch {
  displayName?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  theme?: Theme | null;
  surfaceStyle?: Surface | null;
  wallpaper?: Wallpaper | null;
  voiceSettings?: VoiceSettings | null;
}

const PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, theme, surface_style, wallpaper, voice_settings, created_at";

export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
export const AVATAR_ACCEPT = AVATAR_TYPES.join(",");

interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  theme: string | null;
  surface_style: string | null;
  wallpaper: string | null;
  voice_settings: unknown;
  created_at: string | null;
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    theme: asTheme(row.theme),
    surfaceStyle: asSurface(row.surface_style),
    wallpaper: asWallpaper(row.wallpaper),
    voiceSettings: asVoiceSettings(row.voice_settings),
    createdAt: row.created_at,
  };
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("health_profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapProfile(data as ProfileRow) : null;
}

function toDbPatch(patch: ProfilePatch): Record<string, string | null | VoiceSettings> {
  const db: Record<string, string | null | VoiceSettings> = {};
  if ("displayName" in patch) db["display_name"] = patch.displayName ?? null;
  if ("username" in patch) db["username"] = patch.username ?? null;
  if ("avatarUrl" in patch) db["avatar_url"] = patch.avatarUrl ?? null;
  if ("theme" in patch) db["theme"] = patch.theme ?? null;
  if ("surfaceStyle" in patch) db["surface_style"] = patch.surfaceStyle ?? null;
  if ("wallpaper" in patch) db["wallpaper"] = patch.wallpaper ?? null;
  if ("voiceSettings" in patch) {
    db["voice_settings"] = patch.voiceSettings ? sanitizeVoiceSettings(patch.voiceSettings) : null;
  }
  return db;
}

/** Upserts so accounts created before the profile row existed still get saved. */
export async function updateProfileRow(userId: string, patch: ProfilePatch): Promise<Profile> {
  const db = toDbPatch(patch);
  const { data, error } = await supabase
    .from("health_profiles")
    .upsert({ id: userId, ...db }, { onConflict: "id" })
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return mapProfile(data as ProfileRow);
}

/** Turn a profile save failure into copy that is safe to show in the UI. */
export function describeProfileError(error: unknown): string {
  const detail = (typeof error === "object" && error !== null ? error : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const code = typeof detail.code === "string" ? detail.code : "";
  const message = typeof detail.message === "string" ? detail.message : "";
  if (code === "23505") {
    return message.includes("username")
      ? "That username is already taken. Try another one."
      : "That value is already in use. Try another one.";
  }
  if (code === "23514") {
    return message.includes("username")
      ? "Usernames need 3–20 characters: lowercase letters, numbers and underscores only."
      : "That value isn't allowed. Check it and try again.";
  }
  return "We couldn't save that change. Check your connection and try again.";
}

export function validateAvatarFile(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) {
    return "Choose a JPG, PNG, WebP, GIF or AVIF image.";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "That image is larger than 2 MB. Choose a smaller one.";
  }
  return null;
}

function avatarPath(userId: string): string {
  return `${userId}/avatar`;
}

export async function uploadAvatarFile(userId: string, file: File): Promise<Profile> {
  const invalid = validateAvatarFile(file);
  if (invalid) throw new Error(invalid);

  const path = avatarPath(userId);
  const { error: uploadError } = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, {
    upsert: true,
    contentType: file.type,
    cacheControl: "3600",
  });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return updateProfileRow(userId, { avatarUrl: `${data.publicUrl}?v=${Date.now()}` });
}

export async function removeAvatarFile(userId: string): Promise<Profile> {
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([avatarPath(userId)]);
  if (error) throw error;
  return updateProfileRow(userId, { avatarUrl: null });
}
