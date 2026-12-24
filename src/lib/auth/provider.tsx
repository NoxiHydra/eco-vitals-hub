import type { Session, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { supabase } from "@/integrations/supabase/client";
import { PRODUCTION_AUTH_CALLBACK_URL } from "@/lib/site";

import { checkUsername, createUsernameAccount, signInWithUsername } from "./account.functions";
import {
  describeProfileError,
  fetchProfile,
  removeAvatarFile,
  updateProfileRow,
  uploadAvatarFile,
  validateAvatarFile,
  type Profile,
  type ProfilePatch,
} from "./profile";
import { normalizeUsername, validatePassword, validateUsername } from "./username";

export type AuthStatus = "loading" | "signed-in" | "signed-out" | "unavailable";

export interface AuthResult {
  ok: boolean;
  message?: string | undefined;
  needsConfirmation?: boolean | undefined;
}

export interface SignUpInput {
  username: string;
  password: string;
  /** Optional: leave empty for a username-only account. */
  email?: string | undefined;
  displayName?: string | undefined;
}

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  profileLoading: boolean;
  /** Signs in with an email address or with a username. */
  signIn: (identifier: string, password: string) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  resendConfirmation: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<AuthResult>;
  uploadAvatar: (file: File) => Promise<AuthResult>;
  removeAvatar: () => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GENERIC_ERROR = "Something went wrong on our side. Try again in a moment.";
const UNREACHABLE_ERROR =
  "We couldn't reach the sign-in service. Check your connection and try again.";

/** Map Supabase auth errors to user-facing copy without leaking raw provider messages. */
function describeAuthError(error: unknown): string {
  const detail = (typeof error === "object" && error !== null ? error : {}) as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  const code = typeof detail.code === "string" ? detail.code : "";
  const status = typeof detail.status === "number" ? detail.status : 0;
  const rawMessage = typeof detail.message === "string" ? detail.message : "";

  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match an account.";
    case "email_not_confirmed":
      return "Confirm your email address first — open the link we sent to your inbox, then sign in.";
    case "user_already_exists":
    case "email_exists":
      return "We couldn't create an account with that email. If you already have one, sign in instead.";
    case "weak_password":
      return "Choose a stronger password — at least 8 characters with a mix of letters and numbers.";
    case "email_address_invalid":
    case "validation_failed":
      return "Enter a valid email address.";
    case "email_address_not_authorized":
      return "We couldn't send a confirmation email to that address. Email delivery isn't set up for it yet.";
    case "signup_disabled":
      return "New sign-ups are turned off right now.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    default:
      if (/username|database error saving new user/i.test(rawMessage)) {
        return "That username is already taken. Try another one.";
      }
      if (status === 429) return "Too many attempts. Wait a minute and try again.";
      return GENERIC_ERROR;
  }
}

function describeAvatarError(error: unknown): string {
  if (error instanceof Error && /^(Choose|That image)/.test(error.message)) return error.message;
  return describeProfileError(error);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const client = supabase;
      const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
        if (!active) return;
        setSession(nextSession ?? null);
        setStatus(nextSession ? "signed-in" : "signed-out");
      });
      unsubscribe = () => listener.subscription.unsubscribe();

      void client.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return;
          setSession((current) => current ?? data.session ?? null);
          setStatus((current) =>
            current === "signed-in" || current === "signed-out"
              ? current
              : data.session
                ? "signed-in"
                : "signed-out",
          );
        })
        .catch(() => {
          if (active) setStatus((current) => (current === "loading" ? "unavailable" : current));
        });
    } catch {
      // Supabase is not configured or the browser blocked storage. The rest of the
      // app still works on-device; only accounts are unavailable.
      setStatus("unavailable");
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    void fetchProfile(userId).then(
      (next) => {
        if (cancelled) return;
        setProfile(next);
        setProfileLoading(false);
      },
      (error: unknown) => {
        console.error("[v0] profile load failed", error);
        if (cancelled) return;
        setProfileLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const signIn = useCallback(async (identifier: string, password: string): Promise<AuthResult> => {
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      return { ok: false, message: "Enter your username or email and your password." };
    }

    try {
      if (trimmed.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (error) return { ok: false, message: describeAuthError(error) };
        if (!data.session) return { ok: false, message: GENERIC_ERROR };
        return { ok: true };
      }

      const result = await signInWithUsername({ data: { username: trimmed, password } });
      if (!result.ok) return { ok: false, message: result.message };
      const { error } = await supabase.auth.setSession({
        access_token: result.session.accessToken,
        refresh_token: result.session.refreshToken,
      });
      if (error) return { ok: false, message: GENERIC_ERROR };
      return { ok: true };
    } catch {
      return { ok: false, message: UNREACHABLE_ERROR };
    }
  }, []);

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthResult> => {
      const username = normalizeUsername(input.username);
      const invalidUsername = validateUsername(username);
      if (invalidUsername) return { ok: false, message: invalidUsername };

      const invalidPassword = validatePassword(input.password);
      if (invalidPassword) return { ok: false, message: invalidPassword };

      const email = input.email?.trim() ?? "";
      const displayName = input.displayName?.trim().slice(0, 80) || undefined;

      if (!email) {
        try {
          const created = await createUsernameAccount({
            data: {
              username,
              password: input.password,
              ...(displayName ? { displayName } : {}),
            },
          });
          if (!created.ok) return { ok: false, message: created.message };

          const signedIn = await signIn(username, input.password);
          if (signedIn.ok) return { ok: true, needsConfirmation: false };
          return {
            ok: true,
            needsConfirmation: false,
            message: "Account created. Sign in with your username and password.",
          };
        } catch {
          return { ok: false, message: UNREACHABLE_ERROR };
        }
      }

      try {
        const availability = await checkUsername({ data: { username } });
        if (!availability.available) {
          return {
            ok: false,
            message: availability.message ?? "That username isn't available. Try another one.",
          };
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password: input.password,
          options: {
            // Confirmation emails always return to the production callback route, even
            // when sign-up is initiated from localhost or a preview host.
            emailRedirectTo: PRODUCTION_AUTH_CALLBACK_URL,
            data: {
              username,
              ...(displayName ? { display_name: displayName } : {}),
            },
          },
        });
        if (error) return { ok: false, message: describeAuthError(error) };
        if (data.session) return { ok: true, needsConfirmation: false };
        return { ok: true, needsConfirmation: true };
      } catch {
        return { ok: false, message: UNREACHABLE_ERROR };
      }
    },
    [signIn],
  );

  const resendConfirmation = useCallback(async (email: string): Promise<AuthResult> => {
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: PRODUCTION_AUTH_CALLBACK_URL },
      });
      if (error) return { ok: false, message: describeAuthError(error) };
      return { ok: true };
    } catch {
      return { ok: false, message: UNREACHABLE_ERROR };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      console.error("[v0] sign out request failed");
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: ProfilePatch): Promise<AuthResult> => {
      if (!userId) return { ok: false, message: "Sign in to change your account." };
      try {
        const next = await updateProfileRow(userId, patch);
        setProfile(next);
        return { ok: true };
      } catch (error) {
        console.error("[v0] profile update failed", error);
        return { ok: false, message: describeProfileError(error) };
      }
    },
    [userId],
  );

  const uploadAvatar = useCallback(
    async (file: File): Promise<AuthResult> => {
      if (!userId) return { ok: false, message: "Sign in to change your photo." };
      const invalid = validateAvatarFile(file);
      if (invalid) return { ok: false, message: invalid };
      try {
        const next = await uploadAvatarFile(userId, file);
        setProfile(next);
        return { ok: true };
      } catch (error) {
        console.error("[v0] avatar upload failed", error);
        return { ok: false, message: describeAvatarError(error) };
      }
    },
    [userId],
  );

  const removeAvatar = useCallback(async (): Promise<AuthResult> => {
    if (!userId) return { ok: false, message: "Sign in to change your photo." };
    try {
      const next = await removeAvatarFile(userId);
      setProfile(next);
      return { ok: true };
    } catch (error) {
      console.error("[v0] avatar removal failed", error);
      return { ok: false, message: describeProfileError(error) };
    }
  }, [userId]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      session,
      profile,
      profileLoading,
      signIn,
      signUp,
      resendConfirmation,
      signOut,
      updateProfile,
      uploadAvatar,
      removeAvatar,
    }),
    [
      status,
      session,
      profile,
      profileLoading,
      signIn,
      signUp,
      resendConfirmation,
      signOut,
      updateProfile,
      uploadAvatar,
      removeAvatar,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
