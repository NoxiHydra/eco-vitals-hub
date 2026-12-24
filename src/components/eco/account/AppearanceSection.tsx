import { Check, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { SURFACE_OPTIONS, WALLPAPER_OPTIONS, type Surface, type Theme } from "@/lib/eco/appearance";
import { useTheme } from "@/lib/eco/theme";

const MODE_OPTIONS: ReadonlyArray<{ id: Theme; label: string; hint: string }> = [
  { id: "light", label: "Light", hint: "Bright, airy surfaces" },
  { id: "dark", label: "Dark", hint: "Deep, low-glare surfaces" },
];

function wallpaperImage(theme: Theme, wallpaper: string | null) {
  const option = WALLPAPER_OPTIONS.find((item) => item.id === wallpaper);
  return option?.image?.[theme] ?? null;
}

export function AppearanceSection() {
  const { theme, surface, wallpaper, setTheme, setSurface, setWallpaper } = useTheme();
  const previewSrc = wallpaperImage(theme, wallpaper);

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
          Glass floats frosted panels over your wallpaper. Solid uses opaque panels for calmer,
          sharper reading.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {SURFACE_OPTIONS.map((option) => {
            const selected = surface === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSurface(option.id as Surface)}
                className={cn(
                  "group flex cursor-pointer flex-col gap-2 rounded-2xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                )}
              >
                <span
                  aria-hidden
                  className="relative block h-20 w-full overflow-hidden rounded-xl border border-border/60 bg-secondary"
                >
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt=""
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : (
                    <span
                      className="absolute inset-0"
                      style={{ background: theme === "dark" ? "#0d1220" : "#e9eef5" }}
                    />
                  )}
                  <span
                    className="absolute inset-3 rounded-lg border"
                    style={
                      option.id === "glass"
                        ? {
                            background:
                              theme === "dark"
                                ? "rgba(18, 24, 44, 0.42)"
                                : "rgba(255, 255, 255, 0.55)",
                            borderColor:
                              theme === "dark"
                                ? "rgba(255, 255, 255, 0.24)"
                                : "rgba(255, 255, 255, 0.8)",
                            backdropFilter: "blur(5px)",
                          }
                        : {
                            background: theme === "dark" ? "#141a2c" : "#ffffff",
                            borderColor: theme === "dark" ? "rgba(255,255,255,0.16)" : "#d9e1ea",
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
          Wallpaper
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Each wallpaper comes in a light and a dark version that matches your mode.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {WALLPAPER_OPTIONS.map((option) => {
            const selected = wallpaper === option.id;
            const src = option.image?.[theme] ?? null;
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
                <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-border/60 bg-secondary">
                  {src ? (
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                    />
                  ) : (
                    <span
                      className="block size-full"
                      style={{ background: theme === "dark" ? "#10172a" : "#f4f7fb" }}
                    />
                  )}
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
