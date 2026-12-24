import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ThemeToggle } from "./ThemeToggle";
import { DemoModeBar } from "./DemoModeBar";
import { AccountCard } from "./AccountCard";
import { MobileNav } from "./MobileNav";
import { NAV } from "./nav";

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
            src="/aurollis-logo-light-transparent.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="w-full dark:hidden"
            width={1695}
            height={325}
          />
          <img
            src="/aurollis-logo-dark-transparent.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="hidden w-full dark:block"
            width={890}
            height={185}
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
        <div className="mx-3 mb-4">
          <AccountCard />
        </div>
      </aside>

      <MobileNav open={menuOpen} onOpenChange={setMenuOpen} />

      <div className="md:pl-60">
        <header className="app-header sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3 sm:px-7 sm:py-4 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
                onClick={() => setMenuOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-label="Open navigation"
              >
                <Menu className="size-5" aria-hidden />
              </button>
              <img
                src="/aurollis-icon-light-transparent.png"
                alt=""
                className="size-9 shrink-0 rounded-xl object-cover dark:hidden md:hidden"
                width={36}
                height={36}
              />
              <img
                src="/aurollis-icon-dark-transparent.png"
                alt=""
                className="hidden size-9 shrink-0 rounded-xl object-cover dark:block md:dark:hidden"
                width={36}
                height={36}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  <span className="hidden sm:inline">
                    Aurollis <span className="text-primary">/</span>{" "}
                  </span>
                  {title}
                </p>
                <p className="hidden text-xs text-muted-foreground md:block">
                  Your personal health workspace
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <DemoModeBar />
        <main className="mx-auto max-w-[1500px] px-4 pb-20 pt-6 sm:px-7 sm:pt-8 lg:px-9 lg:pt-10">
          {header ?? (
            <div className="eco-fade-up mb-7 sm:mb-8">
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
    </div>
  );
}
