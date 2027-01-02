import { Link } from "@tanstack/react-router";
import { Brain, HeartPulse, LayoutDashboard, LayoutGrid, Palette, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useAccountDialog } from "./AccountDialog";
import { ThemeToggle } from "./ThemeToggle";
import { DemoModeBar } from "./DemoModeBar";
import { AccountCard } from "./AccountCard";
import { MobileNav } from "./MobileNav";
import { Logo } from "./Logo";
import { NAV } from "./nav";
import { ScrollFX } from "./ScrollFX";
import { AlertsBell } from "./health/AlertsBell";

const DOCK_ITEMS = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/vitals", label: "Vitals", icon: HeartPulse },
  { to: "/insights", label: "Insights", icon: Brain },
] as const;

export function AppShell({
  title,
  subtitle,
  header,
  meta,
  children,
}: {
  title: string;
  subtitle?: string;
  header?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { open: openAccountDialog } = useAccountDialog();

  return (
    <div className="app-shell min-h-screen text-foreground">
      <ScrollFX />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="app-sidebar fixed inset-y-3 left-3 z-40 hidden w-[15.5rem] flex-col md:flex">
        <Link to="/" className="block px-5 pb-5 pt-5" aria-label="Aurollis home">
          <Logo size="md" />
        </Link>
        <p className="px-6 pb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground/80">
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
        <div className="flex flex-col gap-3 px-3 pb-3">
          <div className="flex items-center justify-between gap-2 px-2">
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground/80">
              Appearance
            </span>
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openAccountDialog("appearance")}
                aria-label="Customize appearance, wallpaper and glass"
                title="Wallpapers & glass"
                className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Palette className="size-4" aria-hidden />
              </button>
              <ThemeToggle />
            </span>
          </div>
          <AccountCard />
        </div>
      </aside>

      <MobileNav open={menuOpen} onOpenChange={setMenuOpen} />

      <div className="md:pl-[17rem]">
        <header
          className="app-header sticky top-0 z-30 md:hidden"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <Link to="/" aria-label="Aurollis home" className="min-w-0">
              <Logo size="sm" showTagline={false} />
            </Link>
            <div className="flex items-center gap-1">
              <AlertsBell />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <header className="app-header sticky top-0 z-30 hidden md:block">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-7 py-3.5 lg:px-9">
            <p className="truncate text-[13px] text-muted-foreground">
              Aurollis <span className="mx-1.5 text-muted-foreground/50">/</span>
              <span className="font-medium text-foreground">{title}</span>
            </p>
            <div className="flex items-center gap-2">
              <AlertsBell />
              <Link
                to="/assistant"
                className="dashboard-pill inline-flex items-center gap-2 text-xs font-medium"
              >
                <Sparkles className="size-3.5" aria-hidden />
                Ask Aurollis
              </Link>
            </div>
          </div>
        </header>

        <DemoModeBar />

        <main
          id="main-content"
          className="mx-auto max-w-[1500px] px-4 pb-[calc(7.25rem+env(safe-area-inset-bottom,0px))] pt-7 sm:px-7 sm:pt-8 md:pb-16 lg:px-9 lg:pt-10"
        >
          {header ?? (
            <div className="eco-fade-up mb-8 sm:mb-10">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
                <div className="min-w-0">
                  <p className="mb-3 text-sm text-muted-foreground">Your health, in focus</p>
                  <h1 className="text-balance font-display text-[2.15rem] font-medium leading-[1.05] tracking-[-0.03em] sm:text-[3.1rem]">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                      {subtitle}
                    </p>
                  )}
                </div>
                {meta ? <div className="shrink-0 pb-1">{meta}</div> : null}
              </div>
            </div>
          )}
          {children}
          <p className="mt-16 text-xs leading-relaxed text-muted-foreground/80">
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
