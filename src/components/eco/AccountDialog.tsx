import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Check,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { useEco } from "@/lib/eco/provider";
import { useAuthDialog } from "./AuthDialog";

interface AccountDialogContextValue {
  open: () => void;
  close: () => void;
}

const AccountDialogContext = createContext<AccountDialogContextValue | null>(null);

const OVERLAY_CLASS =
  "fixed inset-0 z-50 bg-background/55 backdrop-blur-md duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0";

const CONTENT_CLASS =
  "glass-strong fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[25rem] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6 text-foreground outline-none duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 sm:p-7";

export function AccountDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <AccountDialogContext.Provider value={value}>
      {children}
      <DialogPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={OVERLAY_CLASS} />
          <DialogPrimitive.Content className={CONTENT_CLASS}>
            <AccountDialogBody onClose={close} />
            <DialogPrimitive.Close
              className="absolute right-4 top-4 grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close account details"
            >
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </AccountDialogContext.Provider>
  );
}

export function useAccountDialog() {
  const ctx = useContext(AccountDialogContext);
  if (!ctx) throw new Error("useAccountDialog must be used inside AccountDialogProvider");
  return ctx;
}

function formatDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

function AccountDialogBody({ onClose }: { onClose: () => void }) {
  const { status, user, signOut } = useAuth();
  const { syncStatus, syncReady, retrySync } = useEco();
  const { open: openAuth } = useAuthDialog();

  if (status === "loading") {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
        Checking your account…
      </div>
    );
  }

  if (status !== "signed-in" || !user) {
    return (
      <div className="pr-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/12 text-primary">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <DialogPrimitive.Title className="mt-4 text-xl font-semibold tracking-tight">
          You&apos;re signed out
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {status === "unavailable"
            ? "Accounts can't be reached from this browser right now. Your measurements stay on this device."
            : "Sign in to save your measurements and restore them on any device you use."}
        </DialogPrimitive.Description>
        {status !== "unavailable" && (
          <Button
            type="button"
            size="lg"
            className="mt-5 w-full"
            onClick={() => {
              onClose();
              openAuth("signin");
            }}
          >
            Sign in
          </Button>
        )}
      </div>
    );
  }

  const metadataName = user.user_metadata?.["display_name"];
  const displayName = typeof metadataName === "string" ? metadataName.trim() : "";
  const email = user.email ?? "Signed in";
  const initial = (displayName || email).trim().charAt(0).toUpperCase() || "A";
  const memberSince = formatDate(user.created_at);

  const syncCopy =
    syncStatus === "synced"
      ? "Your measurements are saved to your account."
      : syncStatus === "loading"
        ? "Restoring your saved measurements…"
        : syncStatus === "error"
          ? syncReady
            ? "Your last change couldn't be saved. It's still on this device."
            : "We couldn't load your account data."
          : "Saved on this device only.";

  return (
    <div>
      <div className="flex items-center gap-3.5 pr-10">
        <span
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/15 text-xl font-bold text-primary"
          aria-hidden
        >
          {initial}
        </span>
        <div className="min-w-0">
          <DialogPrimitive.Title className="truncate text-lg font-semibold tracking-tight">
            {displayName || "Your account"}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="truncate text-sm text-muted-foreground">
            {email}
          </DialogPrimitive.Description>
        </div>
      </div>

      <dl className="mt-5 flex flex-col gap-2">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/50 px-4 py-3">
          <span className="mt-0.5 text-primary">
            {syncStatus === "synced" ? (
              <Check className="size-4" aria-hidden />
            ) : syncStatus === "loading" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : syncStatus === "error" ? (
              <AlertTriangle className="size-4 text-destructive" aria-hidden />
            ) : (
              <Check className="size-4" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Sync
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed" role="status" aria-live="polite">
              {syncCopy}
            </dd>
          </div>
          {syncStatus === "error" && !syncReady && (
            <Button type="button" variant="outline" size="sm" onClick={retrySync}>
              <RefreshCw className="size-3.5" aria-hidden />
              Retry
            </Button>
          )}
        </div>

        {memberSince && (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/50 px-4 py-3">
            <span className="mt-0.5 text-primary">
              <ShieldCheck className="size-4" aria-hidden />
            </span>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Member since
              </dt>
              <dd className="mt-0.5 text-sm">{memberSince}</dd>
            </div>
          </div>
        )}
      </dl>

      <div className="mt-5 flex flex-col gap-2">
        <Button type="button" variant="outline" size="lg" className="w-full" asChild>
          <Link to="/settings" onClick={onClose}>
            <Settings className="size-4" aria-hidden />
            Settings &amp; privacy
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="w-full text-muted-foreground hover:text-foreground"
          onClick={() => {
            onClose();
            void signOut();
          }}
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      </div>
    </div>
  );
}
