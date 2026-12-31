import { useEffect } from "react";

const REVEAL_SELECTOR = [
  "section",
  "article",
  "details",
  ".glass-panel",
  ".hub-card",
  ".mesh-card",
  ".dashboard-card",
  ".surface-card",
].join(",");

const MAX_REVEAL_BATCH = 7;
const STAGGER_MS = 55;

/**
 * Page-level scroll choreography: a hairline progress bar, a slow parallax on
 * the wallpaper, and staggered reveals for content blocks as they scroll into
 * view. All of it is skipped when the visitor prefers reduced motion, and
 * reveals only arm after JS runs so content is never hidden without it.
 */
export function ScrollFX() {
  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Progress + wallpaper parallax, throttled to one write per frame.
    let frame = 0;
    const updateScroll = () => {
      frame = 0;
      const max = root.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty("--scroll-progress", progress.toFixed(4));
      if (!reduceMotion) {
        const shift = Math.max(-52, Math.min(0, -window.scrollY * 0.055));
        root.style.setProperty("--wall-parallax", `${shift.toFixed(1)}px`);
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    let observer: IntersectionObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let tagFrame = 0;

    if (!reduceMotion && "IntersectionObserver" in window) {
      root.dataset["motion"] = "on";
      observer = new IntersectionObserver(
        (entries) => {
          let visibleIndex = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const element = entry.target as HTMLElement;
            const delay =
              Math.min(MAX_REVEAL_BATCH - 1, visibleIndex % MAX_REVEAL_BATCH) * STAGGER_MS;
            element.style.setProperty("--reveal-delay", `${delay}ms`);
            element.dataset["revealed"] = "true";
            observer?.unobserve(element);
            visibleIndex += 1;
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );

      const tagContent = () => {
        tagFrame = 0;
        const main = document.getElementById("main-content");
        if (!main || !observer) return;

        const candidates = Array.from(main.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)).filter(
          (element) => {
            if (element.dataset["reveal"] === "true") return false;
            if (element.closest("[data-no-reveal]")) return false;
            if (element.closest("[role='dialog'], [role='alertdialog']")) return false;
            return true;
          },
        );
        // Prefer the innermost blocks so grids stagger card-by-card instead of
        // animating a whole section as one slab.
        const leaves = candidates.filter(
          (element) => !candidates.some((other) => other !== element && element.contains(other)),
        );
        for (const element of leaves) {
          element.dataset["reveal"] = "true";
          element.dataset["revealed"] = "false";
          observer.observe(element);
        }
      };

      const scheduleTag = () => {
        if (tagFrame) return;
        tagFrame = window.requestAnimationFrame(tagContent);
      };

      tagContent();
      const main = document.getElementById("main-content");
      if (main) {
        mutationObserver = new MutationObserver(scheduleTag);
        mutationObserver.observe(main, { childList: true, subtree: true });
      }
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      if (tagFrame) window.cancelAnimationFrame(tagFrame);
      observer?.disconnect();
      mutationObserver?.disconnect();
      root.style.removeProperty("--wall-parallax");
      delete root.dataset["motion"];
    };
  }, []);

  return <div className="scroll-progress" aria-hidden />;
}
