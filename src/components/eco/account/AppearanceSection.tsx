import { Check, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { SURFACE_OPTIONS, WALLPAPER_OPTIONS, type Theme } from "@/lib/eco/appearance";
import { useTheme } from "@/lib/eco/theme";

const MODE_OPTIONS: ReadonlyArray<{ id: Theme; label: string; hint: string }> = [
  { id: "light", label: "Light", hint: "Bright, airy surfaces" },
  { id: "dark", label: "Dark", hint: "Deep, low-glare surfaces" },
];

const AURA_BASE: Record<Theme, string> = {
  dark: "#000000",
  light: "#f4f6f5",
};

/** One glow pool that fades through soft stops, like the live aura bloom. */
function auraPool(hue: string, size: string, position: string) {
  return `radial-gradient(${size} at ${position}, ${hue} 0%, color-mix(in oklab, ${hue} 50%, transparent) 30%, color-mix(in oklab, ${hue} 18%, transparent) 50%, color-mix(in oklab, ${hue} 5%, transparent) 66%, transparent 78%)`;
}

/** Swatch background for one wallpaper preset: the same four pools as the page aura. */
function auraBackground(hues: [string, string, string], theme: Theme) {
  // Dark mode stays pure black so the glowing mesh cards float; presets only tint light mode.
  if (theme === "dark") return AURA_BASE.dark;
  const [a, b, c] = hues;
  return [
    auraPool(a, "58% 54%", "14% 2%"),
    auraPool(b, "52% 50%", "92% 20%"),
    auraPool(c, "58% 54%", "88% 98%"),
    auraPool(b, "50% 46%", "2% 78%"),
    AURA_BASE[theme],
  ].join(", ");
}

const FALLBACK_HUES: [string, string, string] = [
  "oklch(0.62 0.24 286)",
  "oklch(0.64 0.18 252)",
  "oklch(0.62 0.24 322)",
];

export function AppearanceSection() {
  const { theme, surface, wallpaper, setTheme, setSurface, setWallpaper } = useTheme();
  const current = WALLPAPER_OPTIONS.find((option) => option.id === wallpaper);
  const auraPreview = auraBackground(current?.hues[theme] ?? FALLBACK_HUES, theme);

  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby="appearance-mode-heading">
        <h3 id="appearance-mode-heading" className="text-sm font-semibold">
          Mode
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Switch between light and dark, or use the toggle in the top bar.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {MODE_OPTIONS.map((option) => {
            const selected = theme === option.id;
            const Icon = option.id === "dark" ? Moon : Sun;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setTheme(option.id)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{option.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {option.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="appearance-surface-heading">
        <h3 id="appearance-surface-heading" className="text-sm font-semibold">
          Surface style
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Glass floats frosted panels over your aura. Solid uses opaque panels for calmer, sharper
          reading.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {SURFACE_OPTIONS.map((option) => {
            const selected = surface === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSurface(option.id)}
                className={cn(
                  "group flex cursor-pointer flex-col gap-2 rounded-2xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                )}
              >
                <span
                  aria-hidden
                  className="relative block h-20 w-full overflow-hidden rounded-xl border border-border/60"
                  style={{ background: auraPreview }}
                >
                  <span
                    className="absolute inset-3 rounded-lg border"
                    style={
                      option.id === "glass"
                        ? {
                            background:
                              theme === "dark"
                                ? "rgba(255, 255, 255, 0.09)"
                                : "rgba(255, 255, 255, 0.5)",
                            borderColor:
                              theme === "dark"
                                ? "rgba(255, 255, 255, 0.26)"
                                : "rgba(255, 255, 255, 0.85)",
                            backdropFilter: "blur(6px) saturate(1.5)",
                          }
                        : {
                            background: theme === "dark" ? "var(--card)" : "var(--card)",
                            borderColor: theme === "dark" ? "rgba(255,255,255,0.14)" : "#ded9f2",
                          }
                    }
                  />
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                      <Check className="size-3" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="px-1 pb-0.5">
                  <span className="block text-sm font-semibold leading-tight">{option.label}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">
                    {option.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="appearance-wallpaper-heading">
        <h3 id="appearance-wallpaper-heading" className="text-sm font-semibold">
          Aura background
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Each preset tints the light canvas. Dark mode stays pure black so the glow cards float.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {WALLPAPER_OPTIONS.map((option) => {
            const selected = wallpaper === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setWallpaper(option.id)}
                className={cn(
                  "group flex cursor-pointer flex-col gap-2 rounded-2xl border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                )}
              >
                <span
                  className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-border/60 transition-transform duration-500 group-hover:scale-[1.02]"
                  style={{ background: auraBackground(option.hues[theme], theme) }}
                >
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="px-1.5 pb-1">
                  <span className="block text-sm font-semibold leading-tight">{option.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {option.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
