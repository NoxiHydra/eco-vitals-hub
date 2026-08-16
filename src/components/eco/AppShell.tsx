import { Link } from "@tanstack/react-router";
import { Activity, Brain, CalendarClock, HeartPulse, Hop as Home, Siren } from "lucide-react";
import type { ReactNode } from "react";

import { DemoModeBar } from "./DemoModeBar";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/insights", label: "Insights", icon: Brain },
  { to: "/vitals", label: "Vitals", icon: HeartPulse },
  { to: "/timeline", label: "Timeline", icon: CalendarClock },
  { to: "/assistant", label: "AI Assistant", icon: Activity },
  { to: "/smart-aid", label: "Smart Aid", icon: Siren },
] as const;

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="brand-gradient-bg grid size-9 place-items-center rounded-xl text-primary-foreground shadow-soft">
              <HeartPulse className="size-5" aria-hidden />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              Eco<span className="brand-gradient-text">Vitals</span>
            </span>
          </Link>

          <nav aria-label="Main" className="-mx-1 overflow-x-auto">
            <ul className="flex items-center gap-1 px-1">
              {NAV.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    activeOptions={{ exact: to === "/" }}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    activeProps={{
                      className:
                        "flex items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-soft",
                    }}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <DemoModeBar />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          {subtitle ? (
            <p className="mt-2 max-w-2xl text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        {children}
        <p className="mt-16 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
          EcoVitals compares your recent measurements with your own historical
          baseline. It does not diagnose conditions and is not a medical device.
          Always speak with a healthcare professional about health concerns.
        </p>
      </main>
    </div>
  );
}
