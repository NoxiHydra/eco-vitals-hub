import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Loader2, Lock, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  listResponderEvents,
  responderSignIn,
  updateResponderEvent,
  type ResponderEvent,
} from "@/lib/eco/responder.functions";

const TITLE = "Emergency response console — EcoVitals 2.0";
const DESCRIPTION =
  "Password-protected console where authorised responders review and update EcoVitals 2.0 emergency alerts.";

export const Route = createFileRoute("/emergency-console")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: ConsolePage,
});

const SESSION_KEY = "ecovitals:responder";

const STATUS_STYLE: Record<string, string> = {
  active: "bg-[var(--color-status-important)]/15 text-[var(--color-status-important)]",
  cancelled: "bg-muted text-muted-foreground",
  resolved: "bg-[var(--color-status-normal)]/15 text-[var(--color-status-normal)]",
  false_alarm: "bg-muted text-muted-foreground",
};

function ConsolePage() {
  const signIn = useServerFn(responderSignIn);
  const listEvents = useServerFn(listResponderEvents);
  const updateEvent = useServerFn(updateResponderEvent);

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<ResponderEvent[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (pass: string) => {
      setBusy(true);
      const result = await listEvents({ data: { password: pass } });
      setBusy(false);
      if (result.error) {
        setLoadError(result.error);
        return false;
      }
      setLoadError(null);
      setEvents(result.events);
      return true;
    },
    [listEvents],
  );

  // Restore a console session for this tab only.
  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (!saved) return;
    setPassword(saved);
    void load(saved).then((ok) => {
      if (ok) setAuthed(true);
      else sessionStorage.removeItem(SESSION_KEY);
    });
  }, [load]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    const result = await signIn({ data: { password } });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error ?? "Sign in failed.");
      return;
    }
    sessionStorage.setItem(SESSION_KEY, password);
    setAuthed(true);
    await load(password);
  }

  async function setStatus(id: string, status: ResponderEvent["status"]) {
    const result = await updateEvent({
      data: { password, id, status: status as "active" | "cancelled" | "resolved" | "false_alarm" },
    });
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(`Marked ${status.replace("_", " ")}.`);
    await load(password);
  }

  function signOut() {
    sessionStorage.removeItem(SESSION_KEY);
    setAuthed(false);
    setEvents([]);
    setPassword("");
  }

  if (!authed) {
    return (
      <main className="relative flex min-h-screen items-center justify-center bg-background px-4">
        <form onSubmit={handleSignIn} className="glass-panel w-full max-w-sm p-7">
          <span className="grid size-11 place-items-center rounded-full bg-primary/12 text-primary">
            <Lock className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold">Responder console</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Emergency records are private. Enter the responder password to continue.
          </p>

          <div className="mt-5 space-y-2">
            <Label htmlFor="responder-password">Password</Label>
            <div className="relative">
              <Input
                id="responder-password"
                type={showPassword ? "text" : "password"}
                value={password}
                autoComplete="current-password"
                onChange={(e) => setPassword(e.target.value)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "View password"}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" className="mt-5 w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Unlock console
          </Button>
        </form>
      </main>
    );
  }

  return (
    <main className="relative mx-auto min-h-screen max-w-5xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Emergency console</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Authorised responders only — {events.length} record{events.length === 1 ? "" : "s"}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load(password)} disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="size-4" aria-hidden />
            )}
            Refresh
          </Button>
          <Button variant="outline" onClick={signOut}>
            Lock
          </Button>
        </div>
      </header>

      {loadError ? (
        <p className="mt-6 text-sm text-[var(--color-status-important)]">{loadError}</p>
      ) : null}

      <ul className="mt-7 space-y-4">
        {events.length === 0 && !busy ? (
          <li className="glass-panel p-6 text-sm text-muted-foreground">
            No emergency records yet.
          </li>
        ) : null}

        {events.map((event) => (
          <li key={event.id} className="glass-panel p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg font-bold">{event.code}</span>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-semibold capitalize ${
                  STATUS_STYLE[event.status] ?? "bg-muted text-muted-foreground"
                }`}
              >
                {event.status.replace("_", " ")}
              </span>
              <span className="glass-chip text-xs capitalize">{event.source}</span>
              {event.simulated ? <span className="glass-chip text-xs">Simulated</span> : null}
              <span className="ml-auto text-xs text-muted-foreground">
                {new Date(event.created_at).toLocaleString()}
              </span>
            </div>

            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Device
                </dt>
                <dd>{event.device_id}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Location
                </dt>
                <dd className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" aria-hidden />
                  {event.location_label ?? "Not shared"}
                  {event.latitude !== null && event.longitude !== null ? (
                    <a
                      className="text-primary underline"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://www.openstreetmap.org/?mlat=${event.latitude}&mlon=${event.longitude}#map=17/${event.latitude}/${event.longitude}`}
                    >
                      map
                    </a>
                  ) : null}
                </dd>
              </div>
            </dl>

            {event.notes ? <p className="mt-3 text-sm">{event.notes}</p> : null}

            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-primary">
                Health snapshot
              </summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-muted/60 p-3 text-xs">
                {JSON.stringify(event.health_snapshot, null, 2)}
              </pre>
            </details>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void setStatus(event.id, "resolved")}>
                <ShieldCheck className="size-4" aria-hidden />
                Mark resolved
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void setStatus(event.id, "false_alarm")}
              >
                False alarm
              </Button>
              {event.status !== "active" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void setStatus(event.id, "active")}
                >
                  Re-open
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
