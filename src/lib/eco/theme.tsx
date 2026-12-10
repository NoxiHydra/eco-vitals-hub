import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "ecovitals:theme";
const LIGHT_ICON =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Z2HIMHNxX7pB5kj8OnR1iDmeOaOzfW.png";
const DARK_ICON =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-NieLsrB757BshbmJmEdW8TwLHtWzSA.png";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  root.style.colorScheme = theme;
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')
    .forEach((link) => {
      link.href = theme === "light" ? LIGHT_ICON : DARK_ICON;
    });
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // A blocked storage API should not prevent the dashboard from rendering.
  }
  return "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Always start with the SSR value so hydration matches, then adopt the
  // stored preference or the default dark theme after mount.
  const [theme, setThemeState] = useState<Theme>("dark");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setThemeState(getInitialTheme());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) applyTheme(theme);
  }, [theme, ready]);

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The selected theme still works for this session if storage is blocked.
    }
  }, []);
  const toggleTheme = useCallback(() => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    setTheme(next);
  }, [setTheme]);

  const value = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme, toggleTheme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/**
 * Inline script injected before hydration so the correct theme is applied on
 * the very first paint — prevents the flash of the wrong mode that was causing
 * the laptop/phone mismatch.
 */
export const themeInitScript = `(function(){var s;try{s=localStorage.getItem("${STORAGE_KEY}")}catch(e){}var t=s==="light"||s==="dark"?s:"dark";var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;document.addEventListener("DOMContentLoaded",function(){var href=r.classList.contains("dark")?"${DARK_ICON}":"${LIGHT_ICON}";document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(function(link){link.href=href})})})() ;`;
