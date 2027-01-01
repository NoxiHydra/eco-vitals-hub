import { AlertTriangle, Check, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { clearAccountData } from "@/lib/auth/account.functions";
import { useHealth } from "@/lib/eco/health/provider";
import { useEco } from "@/lib/eco/provider";
import { DangerConfirm } from "./DangerConfirm";

export function DataSection() {
  const { syncStatus, syncReady, retrySync, purgeLocalData } = useEco();
  const { clearLocalState } = useHealth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncCopy =
    syncStatus === "synced"
      ? "Your measurements are saved to your account and restored on any device you sign in on."
      : syncStatus === "loading"
        ? "Restoring your saved measurements…"
        : syncStatus === "error"
          ? syncReady
            ? "Your last change couldn't be saved. It's still on this device."
            : "We couldn't load your account data."
          : "Saved on this device only.";

  async function handleDeleteAllData() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await clearAccountData();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      purgeLocalData();
      clearLocalState();
      setConfirming(false);
      toast.success("All health data deleted.");
    } catch {
      setError("We couldn't delete all your data. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/40 px-4 py-3.5">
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
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sync
          </p>
          <p className="mt-0.5 text-sm leading-relaxed" role="status" aria-live="polite">
            {syncCopy}
          </p>
        </div>
        {syncStatus === "error" && !syncReady && (
          <Button type="button" variant="outline" size="sm" onClick={retrySync}>
            <RefreshCw className="size-3.5" aria-hidden />
            Retry
          </Button>
        )}
      </div>

      <section aria-labelledby="delete-data-heading">
        <h3 id="delete-data-heading" className="text-sm font-semibold">
          Delete all health data
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Removes every vitals entry, BMI record and Smart Aid report saved to your account and on
          this device. Your account, profile photo, username and appearance stay as they are. This
          can&apos;t be undone.
        </p>

        {confirming ? (
          <DangerConfirm
            phrase="delete_data"
            title="Delete all health data?"
            description="Every vitals entry, BMI record and Smart Aid report will be permanently removed from your account and this device."
            confirmLabel="Delete all data"
            busyLabel="Deleting…"
            busy={busy}
            error={error}
            onConfirm={() => void handleDeleteAllData()}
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
            Delete all data
          </Button>
        )}
      </section>
    </div>
  );
}
