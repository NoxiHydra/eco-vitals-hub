import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/lib/eco/theme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      onClick={toggleTheme}
      className="relative flex h-8 w-[4.25rem] items-center rounded-full border border-border bg-secondary p-1 transition-all duration-300 hover:border-primary/40 hover:shadow-soft"
    >
      <span
        className={`grid size-6 place-items-center rounded-full text-white shadow-md transition-transform duration-300 ease-out ${
          isDark
            ? "translate-x-[2.15rem] bg-gradient-to-br from-violet-500 to-indigo-600"
            : "translate-x-0 bg-gradient-to-br from-amber-400 to-orange-500"
        }`}
      >
        {isDark ? (
          <Moon className="size-3.5" aria-hidden />
        ) : (
          <Sun className="size-3.5" aria-hidden />
        )}
      </span>
    </button>
  );
}
