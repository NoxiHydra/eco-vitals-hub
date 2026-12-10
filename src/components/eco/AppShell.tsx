import { Link } from "@tanstack/react-router";
import {
  Activity,
  Brain,
  CalendarClock,
  HeartPulse,
  LayoutDashboard,
  Menu,
  ShieldPlus,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { ThemeToggle } from "./ThemeToggle";
import { DemoModeBar } from "./DemoModeBar";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/vitals", label: "Vitals", icon: HeartPulse },
  { to: "/insights", label: "Insights", icon: Brain },
  { to: "/timeline", label: "Timeline", icon: CalendarClock },
  { to: "/assistant", label: "AI Assistant", icon: Activity },
  { to: "/smart-aid", label: "Smart Aid", icon: ShieldPlus },
] as const;

export function AppShell({
  title,
  subtitle,
  header,
  children,
}: {
  title: string;
  subtitle?: string;
  header?: ReactNode;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-shell min-h-screen bg-background text-foreground">
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border md:flex">
        <Link to="/" className="block px-4 py-6" aria-label="Aurollis home">
          <img
            src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-srALbCDRWyxDCuEDvzMMesODTuHm5D.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="w-full rounded-xl dark:hidden"
            width={2117}
            height={743}
          />
          <img
            src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-EUPldAeUXBc0vBwV7FtfbchkeE0BDA.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="hidden w-full rounded-xl dark:block"
            width={958}
            height={338}
          />
        </Link>
        <p className="px-7 pb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Workspace
        </p>
        <nav aria-label="Main navigation" className="flex-1 px-3">
          <ul className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  activeOptions={{ exact: to === "/" }}
                  className="nav-link flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                  activeProps={{
                    className:
                      "nav-link nav-link-active flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-foreground",
                  }}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mx-4 mb-5 rounded-2xl border border-border bg-card/60 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldPlus className="size-4 text-primary" aria-hidden /> Your health, your way
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Your measurements and history, all in one place.
          </p>
        </div>
      </aside>
      <div className="md:pl-60">
        <header className="app-header sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-4 sm:px-7 lg:px-9">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="grid size-10 place-items-center rounded-xl border border-border bg-card md:hidden"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-controls="mobile-navigation"
                aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              >
                {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
              <img
                src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Z2HIMHNxX7pB5kj8OnR1iDmeOaOzfW.png"
                alt=""
                className="size-10 rounded-xl object-cover dark:hidden md:hidden"
                width={40}
                height={40}
              />
              <img
                src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-NieLsrB757BshbmJmEdW8TwLHtWzSA.png"
                alt=""
                className="hidden size-10 rounded-xl object-cover dark:block md:dark:hidden"
                width={40}
                height={40}
              />
              <div>
                <p className="text-sm font-semibold">
                  Aurollis <span className="text-primary">/</span> {title}
                </p>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Your personal health workspace
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded-full border border-border bg-card/60 px-4 py-2 text-xs text-muted-foreground sm:block">
                Personal health dashboard
              </span>
              <ThemeToggle />
            </div>
          </div>
          {menuOpen && (
            <nav
              id="mobile-navigation"
              aria-label="Mobile navigation"
              className="border-t border-border px-4 py-3 md:hidden"
            >
              <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {NAV.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      onClick={() => setMenuOpen(false)}
                      activeOptions={{ exact: to === "/" }}
                      className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                      activeProps={{
                        className:
                          "nav-link-active flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-foreground",
                      }}
                    >
                      <Icon className="size-4" aria-hidden />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>
        <DemoModeBar />
        <main className="mx-auto max-w-[1500px] px-4 pb-20 pt-8 sm:px-7 lg:px-9 lg:pt-10">
          {header ?? (
            <div className="eco-fade-up mb-8">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Your health, in focus
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {subtitle}
                </p>
              )}
            </div>
          )}
          {children}
          <p className="mt-16 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
            Aurollis compares your recent measurements with your own historical baseline. It does
            not diagnose conditions and is not a medical device. Always speak with a healthcare
            professional about health concerns.
          </p>
        </main>
      </div>
    </div>
  );
}
