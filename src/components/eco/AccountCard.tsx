import { AlertTriangle, Check, ChevronRight, Loader2, LogOut, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { useEco } from "@/lib/eco/provider";
import { useAccountDialog } from "./AccountDialog";
import { useAuthDialog } from "./AuthDialog";

const CARD_CLASS = "rounded-2xl border border-border bg-card/60 p-4";

/**
 * The account box shown at the bottom of the sidebar and inside the mobile
 * navigation drawer. Signed out it is the sign-in prompt; signed in it shows
 * only the essentials (name, email, sync state) and opens the account popup.
 */
export function AccountCard({ onNavigate }: { onNavigate?: () => void }) {
  const { status, user, signOut } = useAuth();
  const { syncStatus, syncReady } = useEco();
  const { open: openAuth } = useAuthDialog();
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
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Sign in to save your measurements and restore them on any device.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Button
                type="button"
                size="sm"
                className="w-full"
                onClick={() => {
                  onNavigate?.();
                  openAuth("signin");
                }}
              >
                Sign in
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => {
                  onNavigate?.();
                  openAuth("signup");
                }}
              >
                Create account
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  const metadataName = user.user_metadata?.["display_name"];
  const displayName = typeof metadataName === "string" ? metadataName.trim() : "";
  const email = user.email ?? "Signed in";
  const initial = (displayName || email).trim().charAt(0).toUpperCase() || "A";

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
      <div className="flex items-center gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary"
          aria-hidden
        >
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{displayName || "Your account"}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
      </div>

      <p
        className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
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

      <div className="mt-3 flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-w-0 flex-1 justify-between pl-3 pr-2"
          onClick={() => {
            onNavigate?.();
            openAccount();
          }}
          aria-haspopup="dialog"
        >
          Account details
          <ChevronRight className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Sign out"
          onClick={() => void signOut()}
        >
          <LogOut className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
