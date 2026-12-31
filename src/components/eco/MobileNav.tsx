import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Palette, X } from "lucide-react";

import { useAccountDialog } from "./AccountDialog";
import { AccountCard } from "./AccountCard";
import { Logo } from "./Logo";
import { NAV } from "./nav";

/**
 * Phone drawer opened from the dock's "More" button: the full workspace nav
 * plus the same account card as the desktop sidebar.
 */
export function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { open: openAccountDialog } = useAccountDialog();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/55 backdrop-blur-md duration-300 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="glass-strong fixed inset-y-0 left-0 z-50 flex w-[min(20rem,88vw)] flex-col !rounded-l-none !rounded-r-[2rem] text-foreground outline-none duration-300 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left"
          style={{
            paddingTop: "env(safe-area-inset-top, 0px)",
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
          }}
        >
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>

          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
            <Link
              to="/"
              onClick={() => onOpenChange(false)}
              className="block min-w-0"
              aria-label="Aurollis home"
            >
              <Logo size="sm" />
            </Link>
            <DialogPrimitive.Close
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    className="nav-link flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    activeProps={{
                      className:
                        "nav-link nav-link-active flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-semibold text-foreground",
                    }}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-2 px-3 pb-5 pt-2">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                openAccountDialog("appearance");
              }}
              className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Palette className="size-4" aria-hidden />
              Wallpapers & glass
            </button>
            <AccountCard onNavigate={() => onOpenChange(false)} />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
