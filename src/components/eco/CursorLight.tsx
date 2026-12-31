import { useEffect, useRef } from "react";

const GLOW_SIZE = 520;
const FOLLOW_EASE = 0.12;
const SPOTLIGHT_SELECTOR = ".glass-panel, .hub-card, .mesh-card";

/**
 * Ambient light that trails the cursor, tinted by the active theme's aura hue,
 * plus a highlight on glass surfaces that follows the pointer across them.
 */
export function CursorLight() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    if (!glow) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: -GLOW_SIZE, y: -GLOW_SIZE };
    const current = { ...target };
    let frame = 0;
    let litSurface: HTMLElement | null = null;

    const render = () => {
      const ease = reduceMotion ? 1 : FOLLOW_EASE;
      current.x += (target.x - current.x) * ease;
      current.y += (target.y - current.y) * ease;
      glow.style.transform = `translate3d(${current.x - GLOW_SIZE / 2}px, ${current.y - GLOW_SIZE / 2}px, 0)`;
      const settled = Math.abs(target.x - current.x) < 0.5 && Math.abs(target.y - current.y) < 0.5;
      frame = settled ? 0 : requestAnimationFrame(render);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      target.x = event.clientX;
      target.y = event.clientY;
      glow.dataset["active"] = "true";
      if (!frame) frame = requestAnimationFrame(render);

      const surface =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(SPOTLIGHT_SELECTOR)
          : null;
      if (litSurface && litSurface !== surface) litSurface.removeAttribute("data-lit");
      litSurface = surface;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      surface.style.setProperty("--my", `${event.clientY - rect.top}px`);
      surface.setAttribute("data-lit", "");
    };

    const onLeave = () => {
      glow.dataset["active"] = "false";
      litSurface?.removeAttribute("data-lit");
      litSurface = null;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      litSurface?.removeAttribute("data-lit");
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1] overflow-hidden">
      <div
        ref={glowRef}
        data-active="false"
        className="cursor-glow"
        style={{ width: GLOW_SIZE, height: GLOW_SIZE }}
      />
    </div>
  );
}
