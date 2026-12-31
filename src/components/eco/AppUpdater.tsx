import { useEffect } from "react";
import { toast } from "sonner";

/** Build id this page was rendered with (injected at build time). */
const CURRENT_BUILD = typeof __APP_BUILD_ID__ === "string" ? __APP_BUILD_ID__ : "dev";
const POLL_INTERVAL_MS = 45_000;
const FIRST_CHECK_DELAY_MS = 8_000;

function isEditable(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable) return true;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function onEmergencyScreen(): boolean {
  return window.location.pathname.startsWith("/emergency");
}

/**
 * Keeps long-lived sessions current: every deployment publishes a new build
 * id, and an already-open app polls /api/version so it can refresh itself as
 * soon as a newer deployment goes live. Refresh waits while the person is
 * typing or on the emergency console, then switches over automatically.
 */
export function AppUpdater() {
  useEffect(() => {
    if (import.meta.env.DEV) return;
    if (!CURRENT_BUILD || CURRENT_BUILD === "dev" || CURRENT_BUILD === "local") return;

    let stopped = false;
    let checking = false;
    let reloading = false;
    let deferred = false;
    let deferredToastId: string | number | undefined;

    const reload = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    const canReloadNow = () =>
      document.visibilityState === "visible" &&
      !isEditable(document.activeElement) &&
      !onEmergencyScreen();

    const applyUpdate = () => {
      if (reloading) return;
      if (canReloadNow()) {
        reload();
        return;
      }
      if (deferred) return;
      deferred = true;
      deferredToastId = toast("A new version of Aurollis is ready", {
        description: "It will switch over as soon as you finish what you're doing.",
        duration: Number.POSITIVE_INFINITY,
        action: { label: "Refresh now", onClick: reload },
      });
    };

    const maybeReloadDeferred = () => {
      if (!deferred || reloading) return;
      if (!canReloadNow() || !document.hasFocus()) return;
      if (deferredToastId !== undefined) toast.dismiss(deferredToastId);
      reload();
    };

    const checkForUpdate = async () => {
      if (checking || stopped || reloading) return;
      checking = true;
      try {
        const response = await fetch("/api/version", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!response.ok) return;
        const payload = (await response.json()) as { version?: unknown };
        const next = typeof payload.version === "string" ? payload.version : "";
        if (!next || next === "dev" || next === "local") return;
        if (next !== CURRENT_BUILD) applyUpdate();
      } catch {
        // Offline or transient failure — the next poll tries again.
      } finally {
        checking = false;
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        maybeReloadDeferred();
        void checkForUpdate();
      }
    };

    const onFocusOut = () => window.setTimeout(maybeReloadDeferred, 400);

    const firstCheck = window.setTimeout(() => void checkForUpdate(), FIRST_CHECK_DELAY_MS);
    const interval = window.setInterval(() => void checkForUpdate(), POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("focusout", onFocusOut);
    window.addEventListener("online", onVisible);

    return () => {
      stopped = true;
      window.clearTimeout(firstCheck);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("online", onVisible);
    };
  }, []);

  return null;
}
