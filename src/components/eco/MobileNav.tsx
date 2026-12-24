import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";

import { AccountCard } from "./AccountCard";
import { NAV } from "./nav";

/**
 * Mobile navigation: a side drawer that slides in from the left over a blurred
 * backdrop, carrying the main nav and the same account card as the desktop sidebar.
 */
export function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/55 backdrop-blur-md duration-300 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(19.5rem,88vw)] flex-col rounded-r-3xl border-r border-border bg-card/85 text-foreground shadow-2xl backdrop-blur-2xl outline-none duration-300 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left"
        >
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>

          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
            <Link
              to="/"
              onClick={() => onOpenChange(false)}
              className="block min-w-0"
              aria-label="Aurollis home"
            >
              <img
                src="/aurollis-logo-light-transparent.png"
                alt="Aurollis — Understand Your Health. Earlier."
                className="h-9 w-auto dark:hidden"
                width={1695}
                height={325}
              />
              <img
                src="/aurollis-logo-dark-transparent.png"
                alt="Aurollis — Understand Your Health. Earlier."
                className="hidden h-9 w-auto dark:block"
                width={890}
                height={185}
              />
            </Link>
            <DialogPrimitive.Close
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close navigation"
            >
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>

          <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-3 py-2">
            <p className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Workspace
            </p>
            <ul className="flex flex-col gap-1">
              {NAV.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    onClick={() => onOpenChange(false)}
                    activeOptions={{ exact: to === "/" }}
                    className="nav-link flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    activeProps={{
                      className:
                        "nav-link nav-link-active flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold text-foreground",
                    }}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="px-3 pb-5 pt-2">
            <AccountCard onNavigate={() => onOpenChange(false)} />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
