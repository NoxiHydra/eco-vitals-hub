import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { normalizeUsername, usernameToEmail, validatePassword, validateUsername } from "./username";

const RATE_LIMITED_MESSAGE = "Too many attempts. Wait a minute and try again.";
const GENERIC_SIGNUP_ERROR = "We couldn't create your account right now. Try again in a moment.";
const USERNAME_TAKEN = "That username is already taken. Try another one.";
const ATTEMPTS_PER_MINUTE = 20;

const UsernameInput = z.object({ username: z.string().min(1).max(64) });

const CreateUsernameAccountInput = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(200),
  displayName: z.string().max(80).optional(),
});

const UsernameSignInInput = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(200),
});

const DeleteAccountInput = z.object({ confirmation: z.literal("delete_acc") });

/** Simple per-IP budget stored in the existing ai_request_log table. Fails open. */
async function allowAttempt(scope: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = (
      (await import("@tanstack/react-start/server")).getRequest()?.headers.get("x-forwarded-for") ??
      ""
    )
      .split(",")[0]
      ?.trim();
    const clientKey = `auth:${scope}:${ip || "unknown"}`;
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("ai_request_log")
      .select("id", { count: "exact", head: true })
      .eq("client_key", clientKey)
      .gte("created_at", since);
    if ((count ?? 0) >= ATTEMPTS_PER_MINUTE) return false;
    await supabaseAdmin.from("ai_request_log").insert({ client_key: clientKey });
    return true;
  } catch {
    return true;
  }
}

async function usernameExists(username: string): Promise<boolean | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("health_profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (error) return null;
    return Boolean(data);
  } catch {
    return null;
  }
}

/** Used before an email sign-up so the username isn't claimed after confirming the inbox. */
export const checkUsername = createServerFn({ method: "POST" })
  .validator((input: unknown) => UsernameInput.parse(input))
  .handler(async ({ data }) => {
    const invalid = validateUsername(data.username);
    if (invalid) return { available: false, message: invalid };

    if (!(await allowAttempt("username"))) {
      return { available: false, message: RATE_LIMITED_MESSAGE };
    }

    const exists = await usernameExists(normalizeUsername(data.username));
    if (exists === null) {
      return { available: false, message: "We couldn't check that username right now. Try again." };
    }
    return exists ? { available: false, message: USERNAME_TAKEN } : { available: true };
  });

/** Creates a ready-to-use account that signs in with a username and password only. */
export const createUsernameAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => CreateUsernameAccountInput.parse(input))
  .handler(async ({ data }) => {
    const invalidUsername = validateUsername(data.username);
    if (invalidUsername) return { ok: false, message: invalidUsername };

    const invalidPassword = validatePassword(data.password);
    if (invalidPassword) return { ok: false, message: invalidPassword };

    if (!(await allowAttempt("signup"))) return { ok: false, message: RATE_LIMITED_MESSAGE };

    const username = normalizeUsername(data.username);
    const exists = await usernameExists(username);
    if (exists === null) return { ok: false, message: GENERIC_SIGNUP_ERROR };
    if (exists) return { ok: false, message: USERNAME_TAKEN };

    const displayName = data.displayName?.trim().slice(0, 80) || undefined;

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: usernameToEmail(username),
        password: data.password,
        email_confirm: true,
        user_metadata: {
          username,
          ...(displayName ? { display_name: displayName } : {}),
        },
      });

      if (error || !created.user) {
        const detail = error?.message ?? "";
        if (/already|exists|registered|duplicate/i.test(detail)) {
          return { ok: false, message: USERNAME_TAKEN };
        }
        console.error("[v0] username signup failed", error);
        return { ok: false, message: GENERIC_SIGNUP_ERROR };
      }
      return { ok: true };
    } catch (error) {
      console.error("[v0] username signup threw", error);
      return { ok: false, message: GENERIC_SIGNUP_ERROR };
    }
  });

/** Signs in with a username, then returns tokens for the browser client to adopt. */
export const signInWithUsername = createServerFn({ method: "POST" })
  .validator((input: unknown) => UsernameSignInInput.parse(input))
  .handler(async ({ data }) => {
    const generic = {
      ok: false as const,
      message: "That username and password don't match an account.",
    };
    if (!(await allowAttempt("signin")))
      return { ok: false as const, message: RATE_LIMITED_MESSAGE };

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("health_profiles")
        .select("id")
        .eq("username", normalizeUsername(data.username))
        .maybeSingle();
      if (profileError || !profile) return generic;

      const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
        profile.id,
      );
      const email = userData?.user?.email;
      if (userError || !email) return generic;

      const { data: signInData, error: signInError } = await supabaseAdmin.auth.signInWithPassword({
        email,
        password: data.password,
      });

      if (signInError || !signInData.session) {
        if (signInError?.code === "email_not_confirmed") {
          return {
            ok: false as const,
            message:
              "Confirm your email first — open the link we emailed you, then sign in with your username.",
          };
        }
        return generic;
      }

      return {
        ok: true as const,
        session: {
          accessToken: signInData.session.access_token,
          refreshToken: signInData.session.refresh_token,
        },
      };
    } catch (error) {
      console.error("[v0] username sign in failed", error);
      return generic;
    }
  });

/** Deletes every health record saved to the signed-in account. */
export const clearAccountData = createServerFn({ method: "POST" }).handler(async () => {
  try {
    const { requireRequestUserId, SESSION_EXPIRED_MESSAGE } = await import("./account.server");
    const userId = await requireRequestUserId();
    if (!userId) return { ok: false as const, message: SESSION_EXPIRED_MESSAGE };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: documentFiles } = await supabaseAdmin.storage
      .from("health-documents")
      .list(userId);
    const documentPaths = (documentFiles ?? []).map((file) => `${userId}/${file.name}`);
    if (documentPaths.length > 0) {
      const { error: documentError } = await supabaseAdmin.storage
        .from("health-documents")
        .remove(documentPaths);
      if (documentError) console.error("[v0] clearing account documents failed", documentError);
    }
    const deletions = await Promise.all([
      supabaseAdmin.from("health_daily_records").delete().eq("user_id", userId),
      supabaseAdmin.from("health_bmi_records").delete().eq("user_id", userId),
      supabaseAdmin.from("health_aid_reports").delete().eq("user_id", userId),
      supabaseAdmin.from("health_checkins").delete().eq("user_id", userId),
      supabaseAdmin.from("health_symptoms").delete().eq("user_id", userId),
      supabaseAdmin.from("health_documents").delete().eq("user_id", userId),
      supabaseAdmin.from("health_notification_preferences").delete().eq("user_id", userId),
    ]);
    const failed = deletions.find((result) => result.error);
    if (failed?.error) {
      console.error("[v0] clearing account data failed", failed.error);
      return {
        ok: false as const,
        message: "We couldn't delete all your data. Try again in a moment.",
      };
    }

    // Keep the account marked as initialized so the device copy isn't re-uploaded.
    const { error: profileError } = await supabaseAdmin
      .from("health_profiles")
      .update({ dataset_initialized_at: new Date().toISOString() })
      .eq("id", userId);
    if (profileError) {
      console.error("[v0] clearing account data marker failed", profileError);
      return {
        ok: false as const,
        message: "We couldn't delete all your data. Try again in a moment.",
      };
    }

    return { ok: true as const };
  } catch (error) {
    console.error("[v0] clearAccountData threw", error);
    return {
      ok: false as const,
      message: "We couldn't delete all your data. Try again in a moment.",
    };
  }
});

/** Permanently deletes the signed-in account, its health data and its avatar. */
export const deleteAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => DeleteAccountInput.parse(input))
  .handler(async ({ data }) => {
    if (data.confirmation !== "delete_acc") {
      return { ok: false as const, message: "Type delete_acc to confirm." };
    }

    try {
      const { requireRequestUserId, SESSION_EXPIRED_MESSAGE } = await import("./account.server");
      const userId = await requireRequestUserId();
      if (!userId) return { ok: false as const, message: SESSION_EXPIRED_MESSAGE };

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const failure = {
        ok: false as const,
        message: "We couldn't delete your account. Try again in a moment.",
      };

      const { data: avatarFiles } = await supabaseAdmin.storage.from("avatars").list(userId);
      const avatarPaths = (avatarFiles ?? []).map((file) => `${userId}/${file.name}`);
      if (avatarPaths.length > 0) {
        const { error: storageError } = await supabaseAdmin.storage
          .from("avatars")
          .remove(avatarPaths);
        if (storageError) console.error("[v0] delete account avatar cleanup failed", storageError);
      }

      const { data: documentFiles } = await supabaseAdmin.storage
        .from("health-documents")
        .list(userId);
      const documentPaths = (documentFiles ?? []).map((file) => `${userId}/${file.name}`);
      if (documentPaths.length > 0) {
        const { error: documentError } = await supabaseAdmin.storage
          .from("health-documents")
          .remove(documentPaths);
        if (documentError)
          console.error("[v0] delete account document cleanup failed", documentError);
      }

      const dataDeletions = await Promise.all([
        supabaseAdmin.from("health_daily_records").delete().eq("user_id", userId),
        supabaseAdmin.from("health_bmi_records").delete().eq("user_id", userId),
        supabaseAdmin.from("health_aid_reports").delete().eq("user_id", userId),
        supabaseAdmin.from("health_checkins").delete().eq("user_id", userId),
        supabaseAdmin.from("health_symptoms").delete().eq("user_id", userId),
        supabaseAdmin.from("health_documents").delete().eq("user_id", userId),
        supabaseAdmin.from("health_notification_preferences").delete().eq("user_id", userId),
      ]);
      const failedDataDeletion = dataDeletions.find((result) => result.error);
      if (failedDataDeletion?.error) {
        console.error(
          "[v0] delete account: clearing health records failed",
          failedDataDeletion.error,
        );
        return failure;
      }

      const { error: profileError } = await supabaseAdmin
        .from("health_profiles")
        .delete()
        .eq("id", userId);
      if (profileError) {
        console.error("[v0] delete account: clearing profile failed", profileError);
        return failure;
      }

      const { error: userError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (userError) {
        console.error("[v0] delete account: auth user removal failed", userError);
        return failure;
      }

      return { ok: true as const };
    } catch (error) {
      console.error("[v0] deleteAccount threw", error);
      return {
        ok: false as const,
        message: "We couldn't delete your account. Try again in a moment.",
      };
    }
  });
