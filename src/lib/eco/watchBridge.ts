/**
 * SmartAid Watch bridge (future hardware).
 *
 * Architecture: SmartAid Watch SOS → this bridge → SmartAid Emergency Mode → database.
 *
 * Today no watch is connected. The bridge exposes one transport-agnostic event so a
 * future Web Bluetooth / companion-app integration only has to dispatch it — the
 * emergency flow, the database record and the responder dashboard stay unchanged.
 */

export const WATCH_SOS_EVENT = "ecovitals:watch-sos";

export type WatchLinkStatus = "not-connected" | "simulated" | "connected";

export interface WatchSosDetail {
  /** Where the SOS came from. `simulated` = demo button, no hardware attached. */
  transport: "simulated" | "bluetooth" | "companion-app";
  deviceName?: string;
}

/** Dispatches an SOS as a future watch would. */
export function emitWatchSos(detail: WatchSosDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<WatchSosDetail>(WATCH_SOS_EVENT, { detail }));
}

/** Subscribes to watch SOS events. Returns an unsubscribe function. */
export function onWatchSos(handler: (detail: WatchSosDetail) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const listener = (event: Event) => {
    handler((event as CustomEvent<WatchSosDetail>).detail);
  };
  window.addEventListener(WATCH_SOS_EVENT, listener);
  return () => window.removeEventListener(WATCH_SOS_EVENT, listener);
}

/** Web Bluetooth availability — used only to describe readiness honestly in the UI. */
export function bluetoothAvailable(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}
