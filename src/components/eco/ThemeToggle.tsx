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
      aria-label="Dark mode"
      title={isDark ? "Light mode" : "Dark mode"}
      onClick={toggleTheme}
      className="relative flex h-8 w-[4.25rem] items-center rounded-full bg-secondary p-1 shadow-[inset_0_1px_1px_var(--glass-edge-soft)] backdrop-blur-md transition-colors duration-300 hover:bg-accent"
    >
      <span
        className={`grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform duration-300 ease-out ${
          isDark ? "translate-x-[2.15rem]" : "translate-x-0"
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
