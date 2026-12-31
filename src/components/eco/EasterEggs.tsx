import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useTheme } from "@/lib/eco/theme";

const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

const SECRET_WORD = "aurollis";
const LOGO_TAPS_TO_PULSE = 5;
const LOGO_TAP_WINDOW_MS = 2_500;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Hidden delights: the Konami code unlocks the Aurora Veil wallpaper, typing
 * the brand name sends a soft aurora wave, and tapping a logo five times makes
 * the mark skip a heartbeat. Everything is keyboard/pointer friendly and does
 * not interfere with normal typing.
 */
export function EasterEggs() {
  const { wallpaper, setWallpaper, unlockWallpaper } = useTheme();
  const [burstKey, setBurstKey] = useState(0);

  const konamiRef = useRef<string[]>([]);
  const typedRef = useRef("");
  const logoTapsRef = useRef<number[]>([]);

  const fireBurst = useCallback(() => {
    setBurstKey((current) => current + 1);
  }, []);

  const unlockAurora = useCallback(() => {
    const newlyUnlocked = unlockWallpaper("aurora");
    if (wallpaper !== "aurora") setWallpaper("aurora");
    fireBurst();
    toast(newlyUnlocked ? "Aurora Veil unlocked" : "Aurora Veil", {
      description: newlyUnlocked
        ? "A secret wallpaper is now yours — find it in Appearance."
        : "The northern lights say hello.",
    });
  }, [fireBurst, setWallpaper, unlockWallpaper, wallpaper]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key;
      const lower = key.length === 1 ? key.toLowerCase() : key;

      // Konami code — arrows + letters, safe during typing because it ends in "b a".
      const expected = KONAMI[konamiRef.current.length];
      if (lower === expected) {
        konamiRef.current.push(lower);
        if (konamiRef.current.length === KONAMI.length) {
          konamiRef.current = [];
          unlockAurora();
        }
      } else {
        konamiRef.current = lower === KONAMI[0] ? [lower] : [];
      }

      if (isTypingTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (key.length === 1 && /[a-z]/i.test(key)) {
        const next = `${typedRef.current}${key.toLowerCase()}`.slice(-SECRET_WORD.length);
        typedRef.current = next;
        if (next === SECRET_WORD) {
          typedRef.current = "";
          fireBurst();
          toast("You found the Aurollis spark", {
            description: "A quiet nod to listening to your body.",
          });
        }
      }
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest(".logo-mark") : null;
      if (!target) return;
      const now = Date.now();
      const recent = logoTapsRef.current.filter((at) => now - at < LOGO_TAP_WINDOW_MS);
      recent.push(now);
      logoTapsRef.current = recent;
      if (recent.length < LOGO_TAPS_TO_PULSE) return;
      logoTapsRef.current = [];
      const marks = Array.from(document.querySelectorAll<HTMLElement>(".logo-mark"));
      for (const mark of marks) {
        mark.classList.remove("logo-pulse");
        // Restart the animation if it is already running.
        void mark.offsetWidth;
        mark.classList.add("logo-pulse");
      }
      window.setTimeout(() => {
        for (const mark of marks) mark.classList.remove("logo-pulse");
      }, 950);
      fireBurst();
      toast("Heartbeat synced", { description: "Aurollis is listening." });
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick);
    };
  }, [fireBurst, unlockAurora]);

  useEffect(() => {
    // A wink for anyone who opens dev tools.
    console.log(
      "%cAurollis",
      "font: 600 22px Sora, system-ui, sans-serif; color: #b6a6ff; letter-spacing: 0.02em;",
    );
    console.log(
      "%cPsst — the old Konami code (↑↑↓↓←→←→ B A) unlocks a hidden wallpaper.",
      "color: #9aa0b4; font: 12px Inter, system-ui, sans-serif;",
    );
  }, []);

  return burstKey > 0 ? <div key={burstKey} className="egg-burst" aria-hidden /> : null;
}
