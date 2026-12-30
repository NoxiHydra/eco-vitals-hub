import { Download, MoreVertical, Share, SquarePlus, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

type InstallSignal = "native" | "ios";
type StepsView = "ios" | "fallback";

interface InstallStep {
  text: string;
  icon: LucideIcon | null;
}

const DISMISS_KEY = "aurollis:install-prompt-dismissed";
// Waits for the intro brand veil (~2s) to clear so the slide-in is actually seen.
const SHOW_DELAY_MS = 2400;
const EXIT_MS = 240;

const IOS_STEPS: readonly InstallStep[] = [
  { text: "Tap the Share button in Safari's toolbar.", icon: Share },
  { text: "Scroll down and choose Add to Home Screen.", icon: SquarePlus },
  { text: "Tap Add to launch AUROLLIS full-screen from your Home Screen.", icon: null },
];

const FALLBACK_STEPS: readonly InstallStep[] = [
  { text: "Open your browser's menu.", icon: MoreVertical },
  { text: "Choose Install app or Add to Home screen.", icon: null },
  { text: "Confirm to add AUROLLIS to your device.", icon: null },
];

const STANDALONE_QUERIES = [
  "(display-mode: standalone)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
];

function readDismissed() {
  try {
    return window.localStorage.getItem(DISMISS_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(DISMISS_KEY, new Date().toISOString());
  } catch {
    // Storage can be blocked (private mode): the dismissal still holds for this visit.
  }
}

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (iosStandalone) return true;
  return STANDALONE_QUERIES.some((query) => window.matchMedia(query).matches);
}

function isIosSafari() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
  if (!isIOS) return false;
  // Only Safari can add a web app to the iOS Home Screen; other browsers and
  // in-app webviews cannot, so they are left untouched.
  return !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV/i.test(ua);
}

export function InstallPrompt() {
  const [signal, setSignal] = useState<InstallSignal | null>(null);
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [steps, setSteps] = useState<StepsView | null>(null);
  const [installing, setInstalling] = useState(false);

  const promptEventRef = useRef<BeforeInstallPromptEvent | null>(null);
  const mountedRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const hide = useCallback((remember: boolean) => {
    if (remember) rememberDismissal();
    setSignal(null);
    setInstalling(false);
    if (!mountedRef.current) return;

    setClosing(true);
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      mountedRef.current = false;
      setMounted(false);
      setClosing(false);
      setSteps(null);
    }, EXIT_MS);
  }, []);

  useEffect(() => {
    if (isStandaloneDisplay() || readDismissed()) return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (isStandaloneDisplay()) return;
      promptEventRef.current = event as BeforeInstallPromptEvent;
      setSignal((current) => current ?? "native");
    };

    const handleInstalled = () => {
      promptEventRef.current = null;
      hide(false);
    };

    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) handleInstalled();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    standaloneQuery.addEventListener("change", handleDisplayModeChange);

    if (isIosSafari()) {
      setSignal((current) => current ?? "ios");
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      standaloneQuery.removeEventListener("change", handleDisplayModeChange);
    };
  }, [hide]);

  useEffect(() => {
    if (!signal) return;
    if (readDismissed() || isStandaloneDisplay()) return;

    const timer = window.setTimeout(() => {
      mountedRef.current = true;
      setClosing(false);
      setMounted(true);
    }, SHOW_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [signal]);

  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    },
    [],
  );

  const handleInstall = async () => {
    if (signal !== "native") {
      setSteps("ios");
      return;
    }

    const promptEvent = promptEventRef.current;
    if (!promptEvent) {
      setSteps("fallback");
      return;
    }

    setInstalling(true);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
      promptEventRef.current = null;
      // A declined native sheet is not a permanent dismissal — it can return next visit.
      hide(false);
    } catch {
      promptEventRef.current = null;
      setInstalling(false);
      setSteps("fallback");
    }
  };

  if (!mounted) return null;

  const showingSteps = steps !== null;
  const activeSteps = steps === "ios" ? IOS_STEPS : FALLBACK_STEPS;
  const title = steps === "ios" ? "Add to Home Screen" : "Install AUROLLIS";
  const description = showingSteps
    ? steps === "ios"
      ? "Add AUROLLIS to your Home Screen for instant, full-screen access:"
      : "Your browser can still install AUROLLIS from its menu:"
    : signal === "ios"
      ? "Add AUROLLIS to your Home Screen for instant, full-screen access."
      : "Keep AUROLLIS one tap away with a full-screen, app-like experience.";

  return (
    <aside
      className="install-prompt"
      data-closing={closing ? "true" : "false"}
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-prompt-title"
      aria-describedby="install-prompt-description"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          hide(true);
        }
      }}
    >
      <div className="install-card p-5">
        <button
          type="button"
          className="install-close"
          onClick={() => hide(true)}
          aria-label="Close install prompt"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="flex items-start gap-3.5 pr-8">
          <span className="install-icon" aria-hidden>
            <img
              src="/icon-192.png"
              alt=""
              width={52}
              height={52}
              draggable={false}
              decoding="async"
            />
          </span>
          <div className="min-w-0">
            <h2
              id="install-prompt-title"
              className="font-display text-[1.0625rem] font-semibold leading-snug tracking-[-0.015em]"
            >
              {title}
            </h2>
            <p
              id="install-prompt-description"
              className="install-muted mt-1.5 text-sm leading-[1.5]"
            >
              {description}
            </p>
          </div>
        </div>

        {showingSteps ? (
          <div className="mt-4">
            <ol className="flex flex-col gap-3" aria-live="polite">
              {activeSteps.map((step, index) => {
                const StepIcon = step.icon;
                return (
                  <li key={step.text} className="flex items-start gap-3">
                    <span className="install-step-index" aria-hidden>
                      {index + 1}
                    </span>
                    <span className="min-w-0 text-sm leading-snug">
                      {step.text}
                      {StepIcon ? (
                        <>
                          {" "}
                          <StepIcon
                            className="install-step-icon inline-block size-4 align-[-0.15em]"
                            aria-hidden
                          />
                        </>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
            <button type="button" className="install-primary mt-4" onClick={() => hide(true)}>
              Got it
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="install-primary mt-4"
              onClick={handleInstall}
              disabled={installing}
            >
              <Download className="size-4" aria-hidden />
              {installing ? "Opening installer…" : "Install App"}
            </button>
            <button type="button" className="install-secondary mt-1" onClick={() => hide(true)}>
              Maybe Later
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
