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
      dark: ["oklch(0.6 0.25 282)", "oklch(0.62 0.2 250)", "oklch(0.58 0.25 326)"],
      light: ["oklch(0.74 0.18 286)", "oklch(0.78 0.12 245)", "oklch(0.8 0.14 322)"],
    },
  },
  {
    id: "prism",
    label: "Prism",
    hint: "Rose, cobalt and amber glass",
    hues: {
      dark: ["oklch(0.62 0.27 6)", "oklch(0.48 0.25 268)", "oklch(0.8 0.17 68)"],
      light: ["oklch(0.82 0.13 5)", "oklch(0.78 0.12 262)", "oklch(0.88 0.11 70)"],
    },
  },
  {
    id: "ember",
    label: "Ember",
    hint: "Amber spotlight with rose edges",
    hues: {
      dark: ["oklch(0.8 0.17 64)", "oklch(0.64 0.23 22)", "oklch(0.52 0.16 335)"],
      light: ["oklch(0.86 0.13 62)", "oklch(0.76 0.17 22)", "oklch(0.74 0.14 330)"],
    },
  },
  {
    id: "tidal",
    label: "Tidal",
    hint: "Jade, mint and sea blue",
    hues: {
      dark: ["oklch(0.68 0.14 164)", "oklch(0.58 0.19 248)", "oklch(0.58 0.2 288)"],
      light: ["oklch(0.76 0.1 165)", "oklch(0.76 0.12 245)", "oklch(0.74 0.13 285)"],
    },
  },
  {
    id: "blush",
    label: "Blush",
    hint: "Soft pink, peach and lilac",
    hues: {
      dark: ["oklch(0.68 0.22 355)", "oklch(0.82 0.13 50)", "oklch(0.6 0.18 300)"],
      light: ["oklch(0.84 0.1 355)", "oklch(0.9 0.08 55)", "oklch(0.82 0.1 300)"],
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
