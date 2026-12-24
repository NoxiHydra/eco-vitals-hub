import { Link } from "@tanstack/react-router";
import { AlertTriangle, Check, ChevronRight, Loader2, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { isUsernameOnlyEmail } from "@/lib/auth/username";
import { useEco } from "@/lib/eco/provider";
import { AvatarBadge } from "./AvatarBadge";
import { useAccountDialog } from "./AccountDialog";

const CARD_CLASS = "rounded-2xl border border-border bg-card/60 p-3";

/**
 * The account box shown at the bottom of the sidebar and inside the mobile
 * drawer. Signed out it is the sign-in prompt; signed in it shows the
 * essentials (photo, name, handle, sync state) and opens the account popup.
 */
export function AccountCard({ onNavigate }: { onNavigate?: () => void }) {
  const { status, user, profile } = useAuth();
  const { syncStatus, syncReady } = useEco();
  const { open: openAccount } = useAccountDialog();

  if (status === "loading") {
    return (
      <div className={CARD_CLASS} role="status" aria-label="Checking your account">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Checking your account…
        </div>
      </div>
    );
  }

  if (status !== "signed-in" || !user) {
    return (
      <div className={CARD_CLASS}>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <UserRound className="size-4 text-primary" aria-hidden />
          Your account
        </div>
        {status === "unavailable" ? (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Accounts can&apos;t be reached right now. Your measurements stay in this browser.
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Sign in to keep your health data on every device.
            </p>
            <Button size="sm" className="mt-3 w-full" asChild>
              <Link to="/login" onClick={onNavigate}>
                Sign in
              </Link>
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              New here?{" "}
              <Link
                to="/login"
                search={{ mode: "signup" }}
                onClick={onNavigate}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Create account
              </Link>
            </p>
          </>
        )}
      </div>
    );
  }

  const username = profile?.username ?? null;
  const displayName = profile?.displayName ?? username ?? "";
  const email = user.email ?? "";
  const usernameOnly = isUsernameOnlyEmail(email);
  const fallbackName =
    displayName || (usernameOnly ? username : email.split("@")[0]) || "Your account";
  const handle = username ? `@${username}` : usernameOnly ? "Username account" : email;

  const syncLabel =
    syncStatus === "synced"
      ? "Synced to your account"
      : syncStatus === "loading"
        ? "Restoring your data…"
        : syncStatus === "error"
          ? syncReady
            ? "Couldn't save last change"
            : "Couldn't load account data"
          : "Saved on this device";

  return (
    <div className={CARD_CLASS}>
      <button
        type="button"
        className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => {
          onNavigate?.();
          openAccount();
        }}
        aria-haspopup="dialog"
      >
        <AvatarBadge src={profile?.avatarUrl} name={fallbackName} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{fallbackName}</span>
          <span className="block truncate text-xs text-muted-foreground">{handle}</span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
        <span className="sr-only">Open account menu</span>
      </button>

      <p
        className="mt-2.5 flex items-center gap-2 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {syncStatus === "synced" ? (
          <Check className="size-3.5 shrink-0 text-primary" aria-hidden />
        ) : syncStatus === "loading" ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
        ) : syncStatus === "error" ? (
          <AlertTriangle className="size-3.5 shrink-0 text-destructive" aria-hidden />
        ) : (
          <Check className="size-3.5 shrink-0" aria-hidden />
        )}
        <span className="leading-snug">{syncLabel}</span>
      </p>
    </div>
  );
}
