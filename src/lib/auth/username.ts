export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
export const USERNAME_RULE = "3–20 characters: lowercase letters, numbers and underscores only.";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/**
 * Username-only accounts get an internal, non-deliverable address so Supabase
 * Auth still has a unique login identifier. Nobody can receive mail there.
 */
export const USERNAME_EMAIL_DOMAIN = "username.aurollis.app";

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "account",
  "api",
  "aurollis",
  "ecovitals",
  "help",
  "login",
  "moderator",
  "root",
  "settings",
  "signin",
  "signup",
  "support",
  "system",
  "www",
]);

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (!username) return "Choose a username.";
  if (!USERNAME_PATTERN.test(username)) return `Usernames need ${USERNAME_RULE}`;
  if (RESERVED_USERNAMES.has(username)) return "That username is reserved. Try another one.";
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use a password of at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Use a password under ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Include at least one letter and one number.";
  }
  return null;
}

export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${USERNAME_EMAIL_DOMAIN}`;
}

/** True when an auth email is the internal, mail-less address used for username accounts. */
export function isUsernameOnlyEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${USERNAME_EMAIL_DOMAIN}`));
}
