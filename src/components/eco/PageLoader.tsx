import { useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { Logo } from "./Logo";

/* Durations mirror the CSS timelines in styles.css. */
const INTRO_TOTAL_MS = 2000;
const ROUTE_TOTAL_MS = 850;
const ROUTE_UNMOUNT_BUFFER_MS = 120;

type LoaderVariant = "intro" | "route";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Full-screen brand moment shown when the app first opens and as a quick
 * shutter flash between routes. Purely decorative, never blocks input.
 *
 * The intro is rendered on the server and animated purely in CSS from the
 * first paint, so hydration never restarts it and it clears itself even if
 * client JavaScript is slow. Client JS only removes the node afterwards and
 * replays the compact variant on route changes.
 */
export function PageLoader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [variant, setVariant] = useState<LoaderVariant | null>("intro");
  const [run, setRun] = useState(0);
  const previousPath = useRef(pathname);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  // The intro starts on first paint; just drop the finished node from the DOM.
  useEffect(() => {
    const remaining = Math.max(0, INTRO_TOTAL_MS - performance.now());
    timers.current.push(window.setTimeout(() => setVariant(null), remaining));
    return clearTimers;
  }, [clearTimers]);

  const replayRoute = useCallback(
    (nextVariant: LoaderVariant) => {
      clearTimers();
      setVariant(nextVariant);
      setRun((n) => n + 1);
      timers.current.push(
        window.setTimeout(() => setVariant(null), ROUTE_TOTAL_MS + ROUTE_UNMOUNT_BUFFER_MS),
      );
    },
    [clearTimers],
  );

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (prefersReducedMotion()) return;
    replayRoute("route");
  }, [pathname, replayRoute]);

  if (!variant) return null;

  return (
    <div key={run} className="eco-loader" data-variant={variant} aria-hidden="true">
      <div className="eco-loader-aura" />
      <div className="eco-loader-stage">
        <div className="eco-loader-emblem">
          <span className="eco-loader-dial" />
          <span className="eco-loader-sweep" />
          <Logo markOnly size="lg" className="eco-loader-mark h-20" />
        </div>
        <span className="logo-wordmark eco-loader-word">aurollis</span>
        <p className="eco-loader-tagline">Understand Your Health. Earlier.</p>
        <span className="eco-loader-progress">
          <span />
        </span>
      </div>
    </div>
  );
}
