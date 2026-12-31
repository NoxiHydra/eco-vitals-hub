import { Check, Lock, Moon, RotateCcw, Shuffle, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  GLASS_LIMITS,
  SURFACE_OPTIONS,
  WALLPAPER_OPTIONS,
  type GlassPrefs,
  type Theme,
  type WallpaperOption,
} from "@/lib/eco/appearance";
import { useTheme } from "@/lib/eco/theme";

const MODE_OPTIONS: ReadonlyArray<{ id: Theme; label: string; hint: string }> = [
  { id: "light", label: "Light", hint: "Bright, airy surfaces" },
  { id: "dark", label: "Dark", hint: "Deep, low-glare surfaces" },
];

type GlassKey = keyof GlassPrefs;

const GLASS_CONTROLS: ReadonlyArray<{
  key: GlassKey;
  label: string;
  hint: string;
  format: (value: number) => string;
}> = [
  {
    key: "blur",
    label: "Backdrop blur",
    hint: "How far the wallpaper is frosted behind panels",
    format: (value) => `${Math.round(value)} px`,
  },
  {
    key: "opacity",
    label: "Frost density",
    hint: "How strongly the glass tint covers the wallpaper",
    format: (value) => `${Math.round(value * 100)}%`,
  },
  {
    key: "saturation",
    label: "Color boost",
    hint: "Saturation of the colors seen through the glass",
    format: (value) => `${Math.round(value)}%`,
  },
  {
    key: "radius",
    label: "Corner roundness",
    hint: "Panel corner radius across the workspace",
    format: (value) => `${Math.round(value)} px`,
  },
  {
    key: "edge",
    label: "Edge highlight",
    hint: "Strength of the bright top rim on glass panels",
    format: (value) => `${Math.round(value * 100)}%`,
  },
];

function GlassSlider({
  id,
  label,
  hint,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] tabular-nums text-secondary-foreground">
          {valueText}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="glass-range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <p id={`${id}-hint`} className="text-[11px] leading-snug text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

export function AppearanceSection() {
  const {
    theme,
    surface,
    wallpaper,
    glass,
    setTheme,
    setSurface,
    setWallpaper,
    setGlass,
    resetGlass,
    unlockedWallpapers,
  } = useTheme();

  const selectedWallpaper = WALLPAPER_OPTIONS.find((option) => option.id === wallpaper);
  const isUnlocked = (option: WallpaperOption) =>
    !option.secret || unlockedWallpapers.includes(option.id) || option.id === wallpaper;
  const selectable = WALLPAPER_OPTIONS.filter(isUnlocked);
  const glassAtDefault = GLASS_CONTROLS.every(
    ({ key }) =>
      glass[key] ===
      (key === "blur"
        ? 26
        : key === "opacity"
          ? 1
          : key === "saturation"
            ? 150
            : key === "radius"
              ? 32
              : 1),
  );

  function shuffleWallpaper() {
    const pool = selectable.filter((option) => option.id !== wallpaper);
    if (pool.length === 0) return;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) setWallpaper(next.id);
  }

  return (
    <div className="flex flex-col gap-8">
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

      <section aria-labelledby="appearance-wallpaper-heading">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="appearance-wallpaper-heading" className="text-sm font-semibold">
              Wallpaper
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Cinematic glass scenes sit behind the app. Each one also tints glass edges and cursor
              light.
            </p>
          </div>
          <button
            type="button"
            onClick={shuffleWallpaper}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Shuffle className="size-3.5" aria-hidden />
            Shuffle
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {WALLPAPER_OPTIONS.map((option) => {
            const unlocked = isUnlocked(option);
            const selected = wallpaper === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                aria-disabled={!unlocked}
                disabled={!unlocked}
                onClick={() => unlocked && setWallpaper(option.id)}
                title={unlocked ? option.hint : "Secret wallpaper — find the hidden code"}
                className={cn(
                  "group relative flex flex-col gap-2 rounded-2xl border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                  !unlocked && "cursor-not-allowed opacity-70 hover:border-border hover:bg-card/40",
                )}
              >
                <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-border/60 transition-transform duration-500 group-hover:scale-[1.02]">
                  {option.thumb ? (
                    <img
                      src={option.thumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={480}
                      height={300}
                      className={cn(
                        "size-full object-cover transition duration-500",
                        !unlocked && "scale-110 blur-[3px] brightness-75",
                      )}
                    />
                  ) : (
                    <span
                      aria-hidden
                      className={cn(
                        "wallpaper-swatch-ink block size-full transition duration-500",
                        !unlocked && "scale-110 blur-[3px] brightness-75",
                      )}
                    />
                  )}
                  {!unlocked && (
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                        <Lock className="size-4" aria-hidden />
                      </span>
                    </span>
                  )}
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="px-1.5 pb-1">
                  <span className="block text-sm font-semibold leading-tight">
                    {unlocked ? option.label : "Locked"}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {unlocked ? option.hint : "Secret — unlock with a hidden code"}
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
                onClick={() => setSurface(option.id)}
                className={cn(
                  "group flex cursor-pointer flex-col gap-2 rounded-2xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/40 hover:border-primary/40 hover:bg-accent",
                )}
              >
                <span className="relative block h-20 w-full overflow-hidden rounded-xl border border-border/60">
                  {selectedWallpaper?.thumb ? (
                    <img
                      src={selectedWallpaper.thumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : selectedWallpaper ? (
                    <span aria-hidden className="wallpaper-swatch-ink absolute inset-0" />
                  ) : null}
                  <span
                    className="absolute inset-3 rounded-lg border"
                    style={
                      option.id === "glass"
                        ? {
                            background: "var(--glass-surface)",
                            borderColor: "var(--glass-edge)",
                            backdropFilter:
                              "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
                          }
                        : {
                            background: "var(--card)",
                            borderColor: "var(--border)",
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

      <section aria-labelledby="appearance-glass-heading">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="appearance-glass-heading" className="text-sm font-semibold">
              Glass lab
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Shape the frosted glass itself. Changes apply live across the whole app and are saved
              on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={resetGlass}
            disabled={glassAtDefault}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Reset
          </button>
        </div>

        <div
          aria-hidden
          className="relative mt-3 h-28 w-full overflow-hidden rounded-2xl border border-border/60"
        >
          {selectedWallpaper?.thumb ? (
            <img
              src={selectedWallpaper.thumb}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
          ) : selectedWallpaper ? (
            <span aria-hidden className="wallpaper-swatch-ink absolute inset-0" />
          ) : null}
          <div className="glass-panel absolute inset-5 grid place-items-center !rounded-2xl text-xs font-medium text-card-foreground">
            Live glass preview
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-4">
          {GLASS_CONTROLS.map((control) => {
            const limits = GLASS_LIMITS[control.key];
            return (
              <GlassSlider
                key={control.key}
                id={`glass-${control.key}`}
                label={control.label}
                hint={control.hint}
                valueText={control.format(glass[control.key])}
                min={limits.min}
                max={limits.max}
                step={limits.step}
                value={glass[control.key]}
                onChange={(value) => setGlass({ [control.key]: value })}
              />
            );
          })}
        </div>
        {surface === "solid" ? (
          <p className="mt-3 rounded-xl bg-secondary/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            You&apos;re on Solid surfaces right now, so glass edits show once you switch back to
            Glass.
          </p>
        ) : null}
      </section>
    </div>
  );
}
