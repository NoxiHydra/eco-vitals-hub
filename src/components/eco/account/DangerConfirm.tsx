import { AlertTriangle, Loader2 } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Two-step guard for destructive account actions: the action stays disabled
 * until the person types the exact confirmation phrase.
 */
export function DangerConfirm({
  phrase,
  title,
  description,
  confirmLabel,
  busyLabel,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  phrase: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === phrase;

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Enter during CJK IME composition confirms the candidate; never submit then.
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault();
    }
  }

  return (
    <form
      className="mt-4 rounded-2xl border border-destructive/40 bg-destructive/5 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (matches && !busy) onConfirm();
      }}
      onKeyDown={handleKeyDown}
      aria-label={title}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-destructive">{title}</h3>
          <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <Label htmlFor={inputId} className="text-xs font-medium">
          Type{" "}
          <code className="rounded-md bg-destructive/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-destructive">
            {phrase}
          </code>{" "}
          to confirm
        </Label>
        <Input
          id={inputId}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={phrase}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={busy}
          className="h-11 rounded-xl bg-background/60 font-mono"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-foreground"
        >
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" size="sm" disabled={!matches || busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {busy ? busyLabel : confirmLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
