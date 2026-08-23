import { Link } from "@tanstack/react-router";
import { Activity, Brain, CalendarClock, HeartPulse, Hop as Home, Siren } from "lucide-react";
import type { ReactNode } from "react";

import { ThemeToggle } from "./ThemeToggle";
import { DemoModeBar } from "./DemoModeBar";
import { HubBackdrop } from "./HubBackdrop";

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
  header,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Optional replacement for the default title/subtitle page header. */
  header?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background">
      <HubBackdrop />
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-[24px] saturate-150">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-3 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="brand-gradient-bg grid size-9 place-items-center rounded-full text-primary-foreground shadow-soft">
              <HeartPulse className="size-5" aria-hidden />
            </span>
            <span className="font-display text-[1.45rem] font-bold tracking-tight text-primary">
              EcoVitals <span className="brand-gradient-text text-sm align-top">2.0</span>
            </span>
          </Link>

          <nav
            aria-label="Main"
            className="-mx-3 order-3 overflow-x-auto border-t border-border/40 px-2 pt-2 sm:-mx-1 sm:border-0 sm:px-0 sm:pt-0 lg:order-none"
          >
            <ul className="flex min-w-max items-center justify-between gap-1 px-1 sm:justify-start sm:gap-1.5">
              {NAV.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    activeOptions={{ exact: to === "/" }}
                    className="flex min-w-[3.6rem] flex-col items-center gap-0.5 whitespace-nowrap rounded-xl border border-transparent px-2 py-1.5 text-[0.68rem] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-primary sm:min-w-0 sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:text-[0.88rem]"
                    activeProps={{
                      className:
                        "flex min-w-[3.6rem] flex-col items-center gap-0.5 whitespace-nowrap rounded-xl border border-transparent bg-primary px-2 py-1.5 text-[0.68rem] font-semibold text-primary-foreground shadow-soft sm:min-w-0 sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:text-[0.88rem]",
                    }}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2 lg:ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <DemoModeBar />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        {header ?? (
          <div className="eco-fade-up mb-8 text-center sm:text-left">
            <h1 className="text-3xl font-bold leading-[1.12] tracking-tight sm:text-[2.6rem]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mx-auto mt-3 max-w-2xl leading-[1.75] text-muted-foreground sm:mx-0">
                {subtitle}
              </p>
            ) : null}
          </div>
        )}
        {children}
        <p className="mt-16 border-t border-border pt-8 text-center text-xs leading-relaxed text-muted-foreground">
          EcoVitals 2.0 compares your recent measurements with your own historical baseline. It does
          not diagnose conditions and is not a medical device. Always speak with a healthcare
          professional about health concerns.
        </p>
      </main>
    </div>
  );
}
