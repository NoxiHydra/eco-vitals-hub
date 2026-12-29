export type Theme = "light" | "dark";
export type Surface = "glass" | "solid";
export type Wallpaper = "violet" | "prism" | "ember" | "tidal" | "blush";

export interface AppearancePrefs {
  theme: Theme;
  surface: Surface;
  wallpaper: Wallpaper;
}

export const DEFAULT_APPEARANCE: AppearancePrefs = {
  theme: "dark",
  surface: "glass",
  wallpaper: "violet",
};

export const THEMES: readonly Theme[] = ["light", "dark"];
export const SURFACES: readonly Surface[] = ["glass", "solid"];
export const WALLPAPERS: readonly Wallpaper[] = ["violet", "prism", "ember", "tidal", "blush"];

/** Earlier bitmap wallpapers map onto the closest aura preset. */
const LEGACY_WALLPAPERS: Record<string, Wallpaper> = {
  petals: "violet",
  aurora: "tidal",
  dunes: "ember",
  tide: "tidal",
  ink: "violet",
};

export const SURFACE_OPTIONS: ReadonlyArray<{ id: Surface; label: string; hint: string }> = [
  { id: "glass", label: "Glass", hint: "Frosted, see-through panels over your aura" },
  { id: "solid", label: "Solid", hint: "Opaque panels with crisp edges — calmer to read" },
];

export interface WallpaperOption {
  id: Wallpaper;
  label: string;
  hint: string;
  hues: { dark: [string, string, string]; light: [string, string, string] };
}

export const WALLPAPER_OPTIONS: ReadonlyArray<WallpaperOption> = [
  {
    id: "violet",
    label: "Violet",
    hint: "Indigo bloom on a black canvas",
    hues: {
      dark: ["oklch(0.62 0.24 286)", "oklch(0.64 0.18 252)", "oklch(0.62 0.24 322)"],
      light: ["oklch(0.74 0.18 286)", "oklch(0.78 0.12 245)", "oklch(0.8 0.14 322)"],
    },
  },
  {
    id: "prism",
    label: "Prism",
    hint: "Rose, cobalt and amber glass",
    hues: {
      dark: ["oklch(0.66 0.23 355)", "oklch(0.6 0.2 255)", "oklch(0.8 0.14 70)"],
      light: ["oklch(0.76 0.16 355)", "oklch(0.72 0.14 252)", "oklch(0.85 0.12 72)"],
    },
  },
  {
    id: "ember",
    label: "Ember",
    hint: "Amber spotlight with rose edges",
    hues: {
      dark: ["oklch(0.8 0.16 60)", "oklch(0.64 0.22 12)", "oklch(0.5 0.15 335)"],
      light: ["oklch(0.85 0.13 62)", "oklch(0.76 0.17 20)", "oklch(0.72 0.14 330)"],
    },
  },
  {
    id: "tidal",
    label: "Tidal",
    hint: "Cool aqua over deep sea blue",
    hues: {
      dark: ["oklch(0.74 0.13 200)", "oklch(0.58 0.19 248)", "oklch(0.58 0.2 288)"],
      light: ["oklch(0.8 0.11 200)", "oklch(0.72 0.14 245)", "oklch(0.72 0.14 285)"],
    },
  },
  {
    id: "blush",
    label: "Blush",
    hint: "Soft pink, peach and lilac",
    hues: {
      dark: ["oklch(0.7 0.2 350)", "oklch(0.8 0.12 52)", "oklch(0.62 0.18 300)"],
      light: ["oklch(0.8 0.14 355)", "oklch(0.86 0.1 55)", "oklch(0.76 0.14 300)"],
    },
  },
];

export const APPEARANCE_STORAGE_KEYS = {
  theme: "ecovitals:theme",
  surface: "ecovitals:surface",
  wallpaper: "ecovitals:wallpaper",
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

export function readStoredAppearance(): AppearancePrefs {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    return {
      theme:
        asTheme(localStorage.getItem(APPEARANCE_STORAGE_KEYS.theme)) ?? DEFAULT_APPEARANCE.theme,
      surface:
        asSurface(localStorage.getItem(APPEARANCE_STORAGE_KEYS.surface)) ??
        DEFAULT_APPEARANCE.surface,
      wallpaper:
        asWallpaper(localStorage.getItem(APPEARANCE_STORAGE_KEYS.wallpaper)) ??
        DEFAULT_APPEARANCE.wallpaper,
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
  } catch {
    // The selection still works for this session when storage is blocked.
  }
}

export function applyAppearance(prefs: AppearancePrefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", prefs.theme === "dark");
  root.style.colorScheme = prefs.theme;
  root.dataset["surface"] = prefs.surface;
  root.dataset["wallpaper"] = prefs.wallpaper;
}

/**
 * Inline script injected before hydration so the stored theme, surface style
 * and wallpaper are applied on the first paint instead of flashing defaults.
 */
export const themeInitScript = `(function(){var keys=${JSON.stringify(
  APPEARANCE_STORAGE_KEYS,
)};var allowedWallpapers=${JSON.stringify(
  WALLPAPERS,
)};var legacyWallpapers=${JSON.stringify(LEGACY_WALLPAPERS)};var read=function(name,fallback,allowed){try{var raw=localStorage.getItem(keys[name]);var v=legacyWallpapers[raw]||raw;return allowed.indexOf(v)>-1?v:fallback}catch(e){return fallback}};var t=read("theme","dark",["light","dark"]);var s=read("surface","glass",["glass","solid"]);var w=read("wallpaper","violet",allowedWallpapers);var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;r.dataset.surface=s;r.dataset.wallpaper=w;})();`;
