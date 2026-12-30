import { useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { Logo } from "./Logo";

/* Durations mirror the CSS timeline in styles.css. */
const LOADER_TOTAL_MS = 850;
const UNMOUNT_BUFFER_MS = 120;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Full-screen brand shutter shown when the app first opens and between route
 * changes. Purely decorative, never blocks input.
 *
 * The opening shutter is rendered on the server and animated purely in CSS from
 * the first paint, so hydration never restarts it and it clears itself even if
 * client JavaScript is slow. Client JS only removes the node afterwards and
 * replays the same shutter on route changes.
 */
export function PageLoader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [visible, setVisible] = useState(true);
  const [run, setRun] = useState(0);
  const previousPath = useRef(pathname);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  // The opening shutter starts on first paint; just drop the finished node from the DOM.
  useEffect(() => {
    const remaining = Math.max(0, LOADER_TOTAL_MS + UNMOUNT_BUFFER_MS - performance.now());
    timers.current.push(window.setTimeout(() => setVisible(false), remaining));
    return clearTimers;
  }, [clearTimers]);

  const replayLoader = useCallback(() => {
    clearTimers();
    setVisible(true);
    setRun((n) => n + 1);
    timers.current.push(
      window.setTimeout(() => setVisible(false), LOADER_TOTAL_MS + UNMOUNT_BUFFER_MS),
    );
  }, [clearTimers]);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (prefersReducedMotion()) return;
    replayLoader();
  }, [pathname, replayLoader]);

  if (!visible) return null;

  return (
    <div key={run} className="eco-loader" aria-hidden="true">
      <div className="eco-loader-aura" />
      <div className="eco-loader-stage">
        <div className="eco-loader-emblem">
          <span className="eco-loader-dial" />
          <span className="eco-loader-sweep" />
          <Logo markOnly size="lg" className="eco-loader-mark h-20" />
        </div>
        <span className="logo-wordmark eco-loader-word">aurollis</span>
      </div>
    </div>
  );
}
