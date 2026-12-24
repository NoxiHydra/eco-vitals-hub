/** Canonical public origin for the Aurollis production app. */
export const PRODUCTION_SITE_URL = "https://aurollis.vercel.app";

/** Route that finishes a Supabase email confirmation and signs the user in. */
export const AUTH_CALLBACK_PATH = "/auth/callback";

/** Production URL that Supabase confirmation emails must redirect to. */
export const PRODUCTION_AUTH_CALLBACK_URL = `${PRODUCTION_SITE_URL}${AUTH_CALLBACK_PATH}`;
