import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Check,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  UserRound,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth/provider";
import { useEco } from "@/lib/eco/provider";

export function AccountMenu() {
  const { status, user, signOut } = useAuth();
  const { syncStatus, syncReady, retrySync } = useEco();

  if (status === "loading") {
    return (
      <span
        className="glass-chip hidden items-center gap-2 px-3 py-2 text-xs text-muted-foreground sm:flex"
        role="status"
        aria-label="Checking your account"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      </span>
    );
  }

  if (status !== "signed-in" || !user) {
    return (
      <Link
        to="/login"
        className="glass-chip flex items-center gap-2 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <UserRound className="size-4" aria-hidden />
        Sign in
      </Link>
    );
  }

  const metadataName = user.user_metadata?.["display_name"];
  const displayName = typeof metadataName === "string" ? metadataName.trim() : "";
  const email = user.email ?? "Signed in";
  const initial = (displayName || email).trim().charAt(0).toUpperCase() || "A";

  const syncCopy =
    syncStatus === "synced"
      ? "Synced to your account"
      : syncStatus === "loading"
        ? "Restoring your data…"
        : syncStatus === "error"
          ? syncReady
            ? "Couldn't save your last change"
            : "Couldn't load account data"
          : "Saved on this device";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="glass-chip flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-left text-xs font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Account menu"
        >
          <span
            className="grid size-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary"
            aria-hidden
          >
            {initial}
          </span>
          <span className="hidden max-w-36 truncate sm:block">{displayName || email}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-semibold text-foreground">
            {displayName || "Your account"}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div
          className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {syncStatus === "synced" ? (
            <Check className="size-4 shrink-0 text-primary" aria-hidden />
          ) : syncStatus === "loading" ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          ) : syncStatus === "error" ? (
            <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden />
          ) : (
            <Check className="size-4 shrink-0" aria-hidden />
          )}
          <span className="leading-snug">{syncCopy}</span>
        </div>
        {syncStatus === "error" && !syncReady && (
          <DropdownMenuItem onSelect={() => retrySync()}>
            <RefreshCw className="size-4" aria-hidden />
            Retry restore
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings className="size-4" aria-hidden />
            Settings &amp; privacy
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            void signOut();
          }}
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
