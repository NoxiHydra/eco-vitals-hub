import { useNavigate } from "@tanstack/react-router";
import { LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deleteAccount } from "@/lib/auth/account.functions";
import { useAuth } from "@/lib/auth/provider";
import { isUsernameOnlyEmail } from "@/lib/auth/username";
import { useEco } from "@/lib/eco/provider";
import { DangerConfirm } from "./DangerConfirm";

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export function AccountSection({ onClose }: { onClose: () => void }) {
  const { user, profile, signOut } = useAuth();
  const { purgeLocalData } = useEco();
  const navigate = useNavigate();

  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const email = user?.email ?? "";
  const usernameOnly = isUsernameOnlyEmail(email);
  const memberSince = formatDate(profile?.createdAt ?? user?.created_at);

  async function handleSignOut() {
    onClose();
    await signOut();
    toast.success("Signed out.");
  }

  async function handleDeleteAccount() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deleteAccount({ data: { confirmation: "delete_acc" } });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      purgeLocalData();
      try {
        await signOut();
      } catch {
        // The auth user is already gone; a failed local sign-out still clears on reload.
      }
      toast.success("Your account and all of its data were deleted.");
      onClose();
      void navigate({ to: "/" });
    } catch {
      setError("We couldn't delete your account. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <dl className="flex flex-col gap-2">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/40 px-4 py-3">
          <span className="mt-0.5 text-primary">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Signing in with
            </dt>
            <dd className="mt-0.5 break-all text-sm">
              {usernameOnly ? (
                <>
                  Username <span className="font-semibold">@{profile?.username ?? "—"}</span> and
                  password
                </>
              ) : (
                email
              )}
            </dd>
          </div>
        </div>
        {memberSince && (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/40 px-4 py-3">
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

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        onClick={() => void handleSignOut()}
      >
        <LogOut className="size-4" aria-hidden />
        Sign out
      </Button>

      <section aria-labelledby="delete-account-heading" className="border-t border-border pt-5">
        <h3 id="delete-account-heading" className="text-sm font-semibold">
          Delete account
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Permanently deletes your Aurollis account, profile photo, username, appearance settings
          and every health record saved to it. This can&apos;t be undone, and the same username can
          be used again by someone else once your account is gone.
        </p>

        {confirming ? (
          <DangerConfirm
            phrase="delete_acc"
            title="Delete your account permanently?"
            description="Your account, profile photo and all health records will be erased immediately. This can't be undone."
            confirmLabel="Delete my account"
            busyLabel="Deleting account…"
            busy={busy}
            error={error}
            onConfirm={() => void handleDeleteAccount()}
            onCancel={() => {
              setConfirming(false);
              setError(null);
            }}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-4" aria-hidden />
            Delete account
          </Button>
        )}
      </section>
    </div>
  );
}
