export type Theme = "light" | "dark";
export type Surface = "glass" | "solid";
export type Wallpaper = "violet" | "prism" | "ember" | "tidal" | "blush" | "ink" | "aurora";

/** Live-editable frosted-glass recipe. */
export interface GlassPrefs {
  /** Backdrop blur in pixels. */
  blur: number;
  /** Multiplier on the surface tint alpha (1 = designed default). */
  opacity: number;
  /** Backdrop color saturation percentage. */
  saturation: number;
  /** Panel corner radius in pixels. */
  radius: number;
  /** Edge highlight / hairline strength, 0–1. */
  edge: number;
}

export interface AppearancePrefs {
  theme: Theme;
  surface: Surface;
  wallpaper: Wallpaper;
  glass: GlassPrefs;
}

export const DEFAULT_GLASS: GlassPrefs = {
  blur: 26,
  opacity: 1,
  saturation: 150,
  radius: 32,
  edge: 1,
};

export const GLASS_LIMITS = {
  blur: { min: 0, max: 44, step: 1 },
  opacity: { min: 0.3, max: 1.6, step: 0.05 },
  saturation: { min: 80, max: 220, step: 5 },
  radius: { min: 8, max: 40, step: 1 },
  edge: { min: 0, max: 1, step: 0.05 },
} as const satisfies Record<keyof GlassPrefs, { min: number; max: number; step: number }>;

export const DEFAULT_APPEARANCE: AppearancePrefs = {
  theme: "dark",
  surface: "glass",
  wallpaper: "violet",
  glass: DEFAULT_GLASS,
};

export const THEMES: readonly Theme[] = ["light", "dark"];
export const SURFACES: readonly Surface[] = ["glass", "solid"];
export const WALLPAPERS: readonly Wallpaper[] = [
  "violet",
  "prism",
  "ember",
  "tidal",
  "blush",
  "ink",
  "aurora",
];

/** Earlier bitmap wallpapers map onto the closest preset. */
const LEGACY_WALLPAPERS: Record<string, Wallpaper> = {
  petals: "violet",
  aurora: "violet",
  dunes: "ember",
  tide: "tidal",
  midnight: "violet",
  "midnight-current": "violet",
  "prismatic-glass": "prism",
  "warm-signal": "ember",
};

export const SURFACE_OPTIONS: ReadonlyArray<{ id: Surface; label: string; hint: string }> = [
  { id: "glass", label: "Glass", hint: "Frosted, see-through panels over your wallpaper" },
  { id: "solid", label: "Solid", hint: "Opaque panels with crisp edges — calmer to read" },
];

export interface WallpaperOption {
  id: Wallpaper;
  label: string;
  hint: string;
  /** Optimized webp background shown behind the app; null for plain backdrops. */
  image: string | null;
  /** Small webp preview for the picker; null falls back to a CSS swatch. */
  thumb: string | null;
  /** Aura hues still tint glass edges, cursor light and shimmer. */
  hues: { dark: [string, string, string]; light: [string, string, string] };
  /** Hidden until unlocked through an easter egg. */
  secret?: boolean;
}

export const WALLPAPER_OPTIONS: ReadonlyArray<WallpaperOption> = [
  {
    id: "violet",
    label: "Midnight Current",
    hint: "Indigo light folding through dark glass",
    image: "/wallpapers/violet.webp",
    thumb: "/wallpapers/violet-thumb.webp",
    hues: {
      dark: ["oklch(0.6 0.25 282)", "oklch(0.62 0.2 250)", "oklch(0.58 0.25 326)"],
      light: ["oklch(0.89 0.035 160)", "oklch(0.9 0.03 210)", "oklch(0.92 0.03 135)"],
    },
  },
  {
    id: "prism",
    label: "Prismatic Glass",
    hint: "Rose, cobalt and amber refraction",
    image: "/wallpapers/prism.webp",
    thumb: "/wallpapers/prism-thumb.webp",
    hues: {
      dark: ["oklch(0.62 0.27 6)", "oklch(0.48 0.25 268)", "oklch(0.8 0.17 68)"],
      light: ["oklch(0.9 0.045 5)", "oklch(0.9 0.045 262)", "oklch(0.92 0.05 70)"],
    },
  },
  {
    id: "ember",
    label: "Warm Signal",
    hint: "Amber light rising through smoke",
    image: "/wallpapers/ember.webp",
    thumb: "/wallpapers/ember-thumb.webp",
    hues: {
      dark: ["oklch(0.8 0.17 64)", "oklch(0.64 0.23 22)", "oklch(0.52 0.16 335)"],
      light: ["oklch(0.9 0.045 62)", "oklch(0.89 0.05 25)", "oklch(0.91 0.04 330)"],
    },
  },
  {
    id: "tidal",
    label: "Tidal Glass",
    hint: "Jade waves rolling in sea blue",
    image: "/wallpapers/tidal.webp",
    thumb: "/wallpapers/tidal-thumb.webp",
    hues: {
      dark: ["oklch(0.68 0.14 164)", "oklch(0.58 0.19 248)", "oklch(0.58 0.2 288)"],
      light: ["oklch(0.9 0.04 165)", "oklch(0.9 0.04 245)", "oklch(0.91 0.04 285)"],
    },
  },
  {
    id: "blush",
    label: "Rose Quartz",
    hint: "Soft pink, peach and lilac panes",
    image: "/wallpapers/blush.webp",
    thumb: "/wallpapers/blush-thumb.webp",
    hues: {
      dark: ["oklch(0.68 0.22 355)", "oklch(0.82 0.13 50)", "oklch(0.6 0.18 300)"],
      light: ["oklch(0.91 0.04 355)", "oklch(0.92 0.04 55)", "oklch(0.91 0.04 300)"],
    },
  },
  {
    id: "ink",
    label: "Ink",
    hint: "Old pitch black and white — pure monochrome",
    image: null,
    thumb: null,
    hues: {
      dark: ["oklch(0.95 0 0)", "oklch(0.78 0 0)", "oklch(0.6 0 0)"],
      light: ["oklch(0.88 0 0)", "oklch(0.74 0 0)", "oklch(0.62 0 0)"],
    },
  },
  {
    id: "aurora",
    label: "Aurora Veil",
    hint: "Secret ribbons of emerald and violet",
    image: "/wallpapers/aurora.webp",
    thumb: "/wallpapers/aurora-thumb.webp",
    secret: true,
    hues: {
      dark: ["oklch(0.75 0.17 160)", "oklch(0.62 0.22 290)", "oklch(0.7 0.15 205)"],
      light: ["oklch(0.9 0.05 162)", "oklch(0.91 0.045 288)", "oklch(0.92 0.04 205)"],
    },
  },
];

export const PUBLIC_WALLPAPER_OPTIONS = WALLPAPER_OPTIONS.filter((option) => !option.secret);

export const APPEARANCE_STORAGE_KEYS = {
  theme: "ecovitals:theme",
  surface: "ecovitals:surface",
  wallpaper: "ecovitals:wallpaper",
  glass: "ecovitals:glass",
  unlocked: "ecovitals:unlocked",
} as const;

export function asTheme(value: string | null | undefined): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

export function asSurface(value: string | null | undefined): Surface | null {
  return value === "glass" || value === "solid" ? value : null;
}

export function asWallpaper(value: string | null | undefined): Wallpaper | null {
  if (typeof value !== "string") return null;
  const candidate = LEGACY_WALLPAPERS[value] ?? value;
  return (WALLPAPERS as readonly string[]).includes(candidate) ? (candidate as Wallpaper) : null;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeGlass(input: unknown): GlassPrefs {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  return {
    blur: Math.round(
      clampNumber(raw["blur"], DEFAULT_GLASS.blur, GLASS_LIMITS.blur.min, GLASS_LIMITS.blur.max),
    ),
    opacity: Number(
      clampNumber(
        raw["opacity"],
        DEFAULT_GLASS.opacity,
        GLASS_LIMITS.opacity.min,
        GLASS_LIMITS.opacity.max,
      ).toFixed(2),
    ),
    saturation: Math.round(
      clampNumber(
        raw["saturation"],
        DEFAULT_GLASS.saturation,
        GLASS_LIMITS.saturation.min,
        GLASS_LIMITS.saturation.max,
      ),
    ),
    radius: Math.round(
      clampNumber(
        raw["radius"],
        DEFAULT_GLASS.radius,
        GLASS_LIMITS.radius.min,
        GLASS_LIMITS.radius.max,
      ),
    ),
    edge: Number(
      clampNumber(
        raw["edge"],
        DEFAULT_GLASS.edge,
        GLASS_LIMITS.edge.min,
        GLASS_LIMITS.edge.max,
      ).toFixed(2),
    ),
  };
}

export function readStoredAppearance(): AppearancePrefs {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    let glass: unknown = null;
    try {
      glass = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEYS.glass) ?? "null");
    } catch {
      glass = null;
    }
    return {
      theme:
        asTheme(localStorage.getItem(APPEARANCE_STORAGE_KEYS.theme)) ?? DEFAULT_APPEARANCE.theme,
      surface:
        asSurface(localStorage.getItem(APPEARANCE_STORAGE_KEYS.surface)) ??
        DEFAULT_APPEARANCE.surface,
      wallpaper:
        asWallpaper(localStorage.getItem(APPEARANCE_STORAGE_KEYS.wallpaper)) ??
        DEFAULT_APPEARANCE.wallpaper,
      glass: sanitizeGlass(glass),
    };
  } catch {
    // A blocked storage API should not prevent the app from rendering.
    return DEFAULT_APPEARANCE;
  }
}

export function saveStoredAppearance(prefs: AppearancePrefs) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.theme, prefs.theme);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.surface, prefs.surface);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.wallpaper, prefs.wallpaper);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.glass, JSON.stringify(prefs.glass));
  } catch {
    // The selection still works for this session when storage is blocked.
  }
}

export function readUnlockedWallpapers(): Wallpaper[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEYS.unlocked) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((value) => asWallpaper(typeof value === "string" ? value : null))
      .filter((value): value is Wallpaper => value !== null);
  } catch {
    return [];
  }
}

export function saveUnlockedWallpapers(unlocked: Wallpaper[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.unlocked, JSON.stringify(unlocked));
  } catch {
    // Unlocks still hold for this session when storage is blocked.
  }
}

export function applyAppearance(prefs: AppearancePrefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", prefs.theme === "dark");
  root.style.colorScheme = prefs.theme;
  root.dataset["surface"] = prefs.surface;
  root.dataset["wallpaper"] = prefs.wallpaper;
  applyGlass(prefs.glass);
}

export function applyGlass(glass: GlassPrefs) {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  style.setProperty("--glass-blur", `${glass.blur}px`);
  style.setProperty("--glass-blur-strong", `${Math.round(glass.blur * 1.3)}px`);
  style.setProperty("--glass-blur-soft", `${Math.round(glass.blur * 0.5)}px`);
  style.setProperty("--glass-saturate", `${glass.saturation}%`);
  style.setProperty("--glass-alpha", String(glass.opacity));
  style.setProperty("--glass-radius", `${glass.radius}px`);
  style.setProperty("--glass-edge-alpha", String(glass.edge));
}

/**
 * Inline script injected before hydration so the stored theme, surface style,
 * wallpaper and glass recipe are applied on the first paint instead of flashing
 * defaults.
 */
export const themeInitScript = `(function(){var keys=${JSON.stringify(
  APPEARANCE_STORAGE_KEYS,
)};var allowedWallpapers=${JSON.stringify(WALLPAPERS)};var legacyWallpapers=${JSON.stringify(
  LEGACY_WALLPAPERS,
)};var read=function(name,fallback,allowed){try{var raw=localStorage.getItem(keys[name]);var v=legacyWallpapers[raw]||raw;return allowed.indexOf(v)>-1?v:fallback}catch(e){return fallback}};var t=read("theme","dark",["light","dark"]);var s=read("surface","glass",["glass","solid"]);var w=read("wallpaper","violet",allowedWallpapers);var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;r.dataset.surface=s;r.dataset.wallpaper=w;var g={blur:26,opacity:1,saturation:150,radius:32,edge:1};try{var raw=JSON.parse(localStorage.getItem(keys.glass)||"null");if(raw&&typeof raw==="object"){["blur","opacity","saturation","radius","edge"].forEach(function(k){if(typeof raw[k]==="number"&&isFinite(raw[k]))g[k]=raw[k]})}}catch(e){}r.style.setProperty("--glass-blur",Math.round(g.blur)+"px");r.style.setProperty("--glass-blur-strong",Math.round(g.blur*1.3)+"px");r.style.setProperty("--glass-blur-soft",Math.round(g.blur*0.5)+"px");r.style.setProperty("--glass-saturate",Math.round(g.saturation)+"%");r.style.setProperty("--glass-alpha",String(g.opacity));r.style.setProperty("--glass-radius",Math.round(g.radius)+"px");r.style.setProperty("--glass-edge-alpha",String(g.edge));})();`;
