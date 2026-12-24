export type Theme = "light" | "dark";
export type Surface = "glass" | "solid";
export type Wallpaper = "petals" | "aurora" | "dunes" | "tide" | "ink";

export interface AppearancePrefs {
  theme: Theme;
  surface: Surface;
  wallpaper: Wallpaper;
}

export const DEFAULT_APPEARANCE: AppearancePrefs = {
  theme: "dark",
  surface: "glass",
  wallpaper: "petals",
};

export const THEMES: readonly Theme[] = ["light", "dark"];
export const SURFACES: readonly Surface[] = ["glass", "solid"];
export const WALLPAPERS: readonly Wallpaper[] = ["petals", "aurora", "dunes", "tide", "ink"];

export const SURFACE_OPTIONS: ReadonlyArray<{ id: Surface; label: string; hint: string }> = [
  { id: "glass", label: "Glass", hint: "Frosted, see-through panels over your wallpaper" },
  { id: "solid", label: "Solid", hint: "Opaque panels with crisp edges — calmer to read" },
];

export const WALLPAPER_OPTIONS: ReadonlyArray<{
  id: Wallpaper;
  label: string;
  hint: string;
  image: { light: string; dark: string } | null;
}> = [
  {
    id: "petals",
    label: "Liquid petals",
    hint: "Glassy iridescent petals",
    image: { light: "/liquid-petals-light.png", dark: "/liquid-petals-dark.png" },
  },
  {
    id: "aurora",
    label: "Aurora",
    hint: "Drifting northern lights",
    image: { light: "/wallpapers/aurora-light.jpg", dark: "/wallpapers/aurora-dark.jpg" },
  },
  {
    id: "dunes",
    label: "Dunes",
    hint: "Soft golden sand",
    image: { light: "/wallpapers/dunes-light.jpg", dark: "/wallpapers/dunes-dark.jpg" },
  },
  {
    id: "tide",
    label: "Tide",
    hint: "Deep ocean water",
    image: { light: "/wallpapers/tide-light.jpg", dark: "/wallpapers/tide-dark.jpg" },
  },
  { id: "ink", label: "Ink", hint: "Plain solid backdrop", image: null },
];

export const APPEARANCE_STORAGE_KEYS = {
  theme: "ecovitals:theme",
  surface: "ecovitals:surface",
  wallpaper: "ecovitals:wallpaper",
} as const;

const LIGHT_ICON = "/aurollis-icon-light-transparent.png";
const DARK_ICON = "/aurollis-icon-dark-transparent.png";

export function asTheme(value: string | null | undefined): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

export function asSurface(value: string | null | undefined): Surface | null {
  return value === "glass" || value === "solid" ? value : null;
}

export function asWallpaper(value: string | null | undefined): Wallpaper | null {
  return typeof value === "string" && (WALLPAPERS as readonly string[]).includes(value)
    ? (value as Wallpaper)
    : null;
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

  const icon = prefs.theme === "light" ? LIGHT_ICON : DARK_ICON;
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')
    .forEach((link) => {
      if (link.getAttribute("href") !== icon) link.href = icon;
    });
}

/**
 * Inline script injected before hydration so the stored theme, surface style
 * and wallpaper are applied on the first paint instead of flashing defaults.
 */
export const themeInitScript = `(function(){var keys=${JSON.stringify(
  APPEARANCE_STORAGE_KEYS,
)};var read=function(name,fallback,allowed){try{var v=localStorage.getItem(keys[name]);return allowed.indexOf(v)>-1?v:fallback}catch(e){return fallback}};var t=read("theme","dark",["light","dark"]);var s=read("surface","glass",["glass","solid"]);var w=read("wallpaper","petals",["petals","aurora","dunes","tide","ink"]);var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;r.dataset.surface=s;r.dataset.wallpaper=w;document.addEventListener("DOMContentLoaded",function(){var href=r.classList.contains("dark")?"${DARK_ICON}":"${LIGHT_ICON}";document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(function(link){link.href=href})})})();`;
