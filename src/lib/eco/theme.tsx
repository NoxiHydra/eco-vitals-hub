import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { ProfilePatch } from "@/lib/auth/profile";
import { useAuth } from "@/lib/auth/provider";

import {
  applyAppearance,
  DEFAULT_APPEARANCE,
  DEFAULT_GLASS,
  readStoredAppearance,
  readUnlockedWallpapers,
  sanitizeGlass,
  saveStoredAppearance,
  saveUnlockedWallpapers,
  type AppearancePrefs,
  type GlassPrefs,
  type Surface,
  type Theme,
  type Wallpaper,
} from "./appearance";

export type { GlassPrefs, Surface, Theme, Wallpaper };

interface ThemeContextValue extends AppearancePrefs {
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setSurface: (surface: Surface) => void;
  setWallpaper: (wallpaper: Wallpaper) => void;
  setGlass: (patch: Partial<GlassPrefs>) => void;
  resetGlass: () => void;
  unlockedWallpapers: Wallpaper[];
  unlockWallpaper: (wallpaper: Wallpaper) => boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { profile, updateProfile } = useAuth();

  // Always start with the SSR defaults so hydration matches, then adopt the
  // stored preferences (or the saved account appearance) after mount.
  const [prefs, setPrefs] = useState<AppearancePrefs>(DEFAULT_APPEARANCE);
  const [unlockedWallpapers, setUnlockedWallpapers] = useState<Wallpaper[]>([]);
  const [ready, setReady] = useState(false);
  const adoptedUserId = useRef<string | null>(null);

  useEffect(() => {
    setPrefs(readStoredAppearance());
    setUnlockedWallpapers(readUnlockedWallpapers());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyAppearance(prefs);
    saveStoredAppearance(prefs);
  }, [prefs, ready]);

  // When an account signs in, adopt its saved appearance once; later local
  // changes are mirrored back to the account from the setters below.
  useEffect(() => {
    const userId = profile?.id ?? null;
    if (!userId) {
      adoptedUserId.current = null;
      return;
    }
    if (adoptedUserId.current === userId) return;
    adoptedUserId.current = userId;

    const saved = profile;
    setPrefs((current) => ({
      ...current,
      theme: saved?.theme ?? current.theme,
      surface: saved?.surfaceStyle ?? current.surface,
      wallpaper: saved?.wallpaper ?? current.wallpaper,
    }));
  }, [profile]);

  const commit = useCallback(
    (patch: Partial<AppearancePrefs>) => {
      setPrefs((current) => ({ ...current, ...patch }));
      if (!profile) return;

      const accountPatch: ProfilePatch = {};
      if (patch.theme !== undefined) accountPatch.theme = patch.theme;
      if (patch.surface !== undefined) accountPatch.surfaceStyle = patch.surface;
      if (patch.wallpaper !== undefined) accountPatch.wallpaper = patch.wallpaper;
      if (Object.keys(accountPatch).length > 0) void updateProfile(accountPatch);
    },
    [profile, updateProfile],
  );

  const setTheme = useCallback((theme: Theme) => commit({ theme }), [commit]);
  const setSurface = useCallback((surface: Surface) => commit({ surface }), [commit]);
  const setWallpaper = useCallback((wallpaper: Wallpaper) => commit({ wallpaper }), [commit]);
  const toggleTheme = useCallback(
    () => commit({ theme: prefs.theme === "dark" ? "light" : "dark" }),
    [commit, prefs.theme],
  );

  // Glass tweaks are device-level: applied instantly, never round-tripped to
  // the account, so dragging a slider stays smooth.
  const setGlass = useCallback((patch: Partial<GlassPrefs>) => {
    setPrefs((current) => ({ ...current, glass: sanitizeGlass({ ...current.glass, ...patch }) }));
  }, []);

  const resetGlass = useCallback(() => {
    setPrefs((current) => ({ ...current, glass: { ...DEFAULT_GLASS } }));
  }, []);

  const unlockWallpaper = useCallback(
    (wallpaper: Wallpaper) => {
      if (unlockedWallpapers.includes(wallpaper)) return false;
      const next = [...unlockedWallpapers, wallpaper];
      setUnlockedWallpapers(next);
      saveUnlockedWallpapers(next);
      return true;
    },
    [unlockedWallpapers],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...prefs,
      setTheme,
      toggleTheme,
      setSurface,
      setWallpaper,
      setGlass,
      resetGlass,
      unlockedWallpapers,
      unlockWallpaper,
    }),
    [
      prefs,
      setTheme,
      toggleTheme,
      setSurface,
      setWallpaper,
      setGlass,
      resetGlass,
      unlockedWallpapers,
      unlockWallpaper,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
