import { Link } from "@tanstack/react-router";
import { Brain, HeartPulse, LayoutDashboard, LayoutGrid, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ThemeToggle } from "./ThemeToggle";
import { DemoModeBar } from "./DemoModeBar";
import { AccountCard } from "./AccountCard";
import { MobileNav } from "./MobileNav";
import { Logo } from "./Logo";
import { NAV } from "./nav";

const DOCK_ITEMS = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/vitals", label: "Vitals", icon: HeartPulse },
  { to: "/insights", label: "Insights", icon: Brain },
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
    <div className="app-shell min-h-screen text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col md:flex">
        <Link to="/" className="block px-5 pb-6 pt-6" aria-label="Aurollis home">
          <Logo size="md" />
        </Link>
        <p className="px-6 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Workspace
        </p>
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 pb-2">
          <ul className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  activeOptions={{ exact: to === "/" }}
                  className="nav-link flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                  activeProps={{
                    className:
                      "nav-link nav-link-active flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-foreground",
                  }}
                >
                  <Icon className="size-[18px]" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-3 px-3 pb-4">
          <div className="flex items-center justify-between gap-2 px-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Appearance
            </span>
            <ThemeToggle />
          </div>
          <AccountCard />
        </div>
      </aside>

      <MobileNav open={menuOpen} onOpenChange={setMenuOpen} />

      <div className="md:pl-64">
        <header
          className="app-header sticky top-0 z-30 md:hidden"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <Link to="/" aria-label="Aurollis home" className="min-w-0">
              <Logo size="sm" showTagline={false} />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <header className="app-header sticky top-0 z-30 hidden md:block">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-7 py-3.5 lg:px-9">
            <p className="truncate text-sm text-muted-foreground">
              Aurollis <span className="mx-1.5 text-primary">/</span>
              <span className="font-semibold text-foreground">{title}</span>
            </p>
            <Link
              to="/assistant"
              className="dashboard-pill inline-flex items-center gap-2 text-xs font-semibold"
            >
              <Sparkles className="size-3.5 text-primary" aria-hidden />
              Ask Aurollis
            </Link>
          </div>
        </header>

        <DemoModeBar />

        <main
          id="main-content"
          className="mx-auto max-w-[1500px] px-4 pb-[calc(7.25rem+env(safe-area-inset-bottom,0px))] pt-5 sm:px-7 sm:pt-7 md:pb-16 lg:px-9 lg:pt-9"
        >
          {header ?? (
            <div className="eco-fade-up mb-6 sm:mb-8">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary sm:text-xs">
                Your health, in focus
              </p>
              <h1 className="text-balance text-[1.65rem] font-semibold leading-tight tracking-tight sm:text-4xl">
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
          <p className="mt-14 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground sm:mt-16">
            Aurollis compares your recent measurements with your own historical baseline. It does
            not diagnose conditions and is not a medical device. Always speak with a healthcare
            professional about health concerns.
          </p>
        </main>
      </div>

      <nav aria-label="Quick navigation" className="mobile-dock md:hidden">
        {DOCK_ITEMS.slice(0, 2).map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="dock-item"
            activeProps={{ className: "dock-item dock-item-active" }}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}

        <Link
          to="/assistant"
          aria-label="Ask Aurollis — AI assistant"
          className="dock-orb mx-1"
          activeProps={{ className: "dock-orb dock-orb-active mx-1" }}
        >
          <Sparkles className="size-5" aria-hidden />
        </Link>

        {DOCK_ITEMS.slice(2).map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="dock-item"
            activeProps={{ className: "dock-item dock-item-active" }}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}

        <button
          type="button"
          className="dock-item cursor-pointer"
          onClick={() => setMenuOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
        >
          <LayoutGrid className="size-5" aria-hidden />
          More
        </button>
      </nav>
    </div>
  );
}
