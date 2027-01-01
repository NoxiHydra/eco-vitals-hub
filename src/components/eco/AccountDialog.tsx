import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import {
  AudioLines,
  Database,
  Loader2,
  Palette,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { isUsernameOnlyEmail } from "@/lib/auth/username";
import { cn } from "@/lib/utils";
import { AvatarBadge } from "./AvatarBadge";
import { AccountSection } from "./account/AccountSection";
import { AppearanceSection } from "./account/AppearanceSection";
import { DataSection } from "./account/DataSection";
import { ProfileSection } from "./account/ProfileSection";
import { VoiceSection } from "./account/VoiceSection";

type SectionId = "profile" | "appearance" | "voice" | "data" | "account";

interface AccountDialogContextValue {
  open: (section?: SectionId) => void;
  close: () => void;
}

const AccountDialogContext = createContext<AccountDialogContextValue | null>(null);

interface SectionMeta {
  id: SectionId;
  label: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

const SECTIONS: readonly [SectionMeta, ...SectionMeta[]] = [
  {
    id: "profile",
    label: "Profile",
    icon: UserRound,
    title: "Profile",
    description: "Your photo, display name and the username that identifies you.",
  },
  {
    id: "appearance",
    label: "Appearance",
    icon: Palette,
    title: "Appearance",
    description:
      "Choose light or dark, glass or solid surfaces, and a wallpaper for your workspace.",
  },
  {
    id: "voice",
    label: "Voice & speech",
    icon: AudioLines,
    title: "Voice & speech",
    description:
      "Pick the voice, language and speed Aurollis uses when it reads answers aloud in the assistant and Hands-Free Mode.",
  },
  {
    id: "data",
    label: "Your data",
    icon: Database,
    title: "Your data",
    description: "See how syncing is going and delete the health records stored for you.",
  },
  {
    id: "account",
    label: "Account",
    icon: ShieldCheck,
    title: "Account",
    description: "Your sign-in details, signing out, and permanently deleting your account.",
  },
];

const OVERLAY_CLASS =
  "fixed inset-0 z-50 bg-background/40 backdrop-blur-xl duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0";

const CONTENT_CLASS =
  "glass-strong fixed left-1/2 top-1/2 z-50 flex h-[min(40rem,calc(100dvh-0.75rem))] w-[calc(100vw-0.75rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden !rounded-3xl p-0 text-foreground outline-none duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 sm:h-[min(41rem,calc(100dvh-2.5rem))] sm:w-[calc(100vw-2rem)]";

const CLOSE_BUTTON_CLASS =
  "absolute right-3 top-3 z-10 grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-card/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:right-4 sm:top-4";

/**
 * Account popup: a ChatGPT-style shell with section buttons on the left
 * (horizontal tabs on phones) and the selected section on the right.
 */
export function AccountDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [section, setSection] = useState<SectionId>("profile");

  const open = useCallback((next: SectionId = "profile") => {
    setSection(next);
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <AccountDialogContext.Provider value={value}>
      {children}
      <DialogPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={OVERLAY_CLASS} />
          <DialogPrimitive.Content aria-describedby={undefined} className={CONTENT_CLASS}>
            <DialogPrimitive.Title className="sr-only">Account</DialogPrimitive.Title>
            {isOpen && (
              <AccountDialogBody section={section} onSectionChange={setSection} onClose={close} />
            )}
            <DialogPrimitive.Close className={CLOSE_BUTTON_CLASS} aria-label="Close account popup">
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </AccountDialogContext.Provider>
  );
}

export function useAccountDialog() {
  const ctx = useContext(AccountDialogContext);
  if (!ctx) throw new Error("useAccountDialog must be used inside AccountDialogProvider");
  return ctx;
}

function AccountDialogBody({
  section,
  onSectionChange,
  onClose,
}: {
  section: SectionId;
  onSectionChange: (section: SectionId) => void;
  onClose: () => void;
}) {
  const { status, user, profile } = useAuth();

  if (status === "loading") {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
        Checking your account…
      </div>
    );
  }

  if (status !== "signed-in" || !user) {
    // Appearance and voice are device-level, so they work without an account.
    if (section === "appearance" || section === "voice") {
      return (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          <header className="mb-5 pr-8">
            <h2 className="text-lg font-semibold tracking-tight">
              {section === "voice" ? "Voice & speech" : "Appearance"}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {section === "voice"
                ? "Choose the voice, language and speed for spoken replies, saved on this device. Sign in to sync them across devices."
                : "Wallpapers, glass tuning and light or dark mode, saved on this device. Sign in to sync your theme and wallpaper across devices."}
            </p>
          </header>
          {section === "voice" ? <VoiceSection /> : <AppearanceSection />}
          <div className="mt-6">
            <Button variant="outline" size="sm" asChild>
              <Link to="/login" onClick={onClose}>
                Sign in to sync
              </Link>
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center px-6 py-8 sm:px-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/12 text-primary">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <h2 className="mt-4 pr-8 text-xl font-semibold tracking-tight">You&apos;re signed out</h2>
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Sign in to manage your profile, appearance and saved health data.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button size="lg" asChild className="sm:w-auto">
            <Link to="/login" onClick={onClose}>
              Sign in
            </Link>
          </Button>
          <Button size="lg" variant="outline" onClick={onClose} className="sm:w-auto">
            Close
          </Button>
        </div>
      </div>
    );
  }

  const current = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
  const username = profile?.username ?? null;
  const displayName = profile?.displayName ?? "";
  const email = user.email ?? "";
  const usernameOnly = isUsernameOnlyEmail(email);
  const primaryName =
    displayName ||
    username ||
    (usernameOnly ? "Your account" : email.split("@")[0]) ||
    "Your account";
  const handle = username ? `@${username}` : usernameOnly ? "Username account" : email;

  return (
    <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
      <aside className="flex shrink-0 flex-col gap-3 border-b border-border/70 px-3 py-3 sm:w-60 sm:border-b-0 sm:border-r sm:px-4 sm:py-5">
        <div className="flex min-w-0 items-center gap-3 pr-10 sm:flex-col sm:items-start sm:gap-3 sm:px-1 sm:pr-0">
          <AvatarBadge src={profile?.avatarUrl} name={primaryName} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{primaryName}</p>
            <p className="truncate text-xs text-muted-foreground">{handle}</p>
          </div>
        </div>

        <nav
          aria-label="Account sections"
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-1 sm:flex-col sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {SECTIONS.map(({ id, label, icon: Icon }) => {
            const active = id === section;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSectionChange(id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-full",
                  active
                    ? "bg-primary/12 text-foreground shadow-[inset_0_-2px_0_var(--primary)] sm:bg-primary/10 sm:shadow-[inset_2px_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <Icon className={cn("size-4 shrink-0", active && "text-primary")} aria-hidden />
                {label}
              </button>
            );
          })}
        </nav>

        <p className="mt-auto hidden px-1 pt-3 text-[11px] leading-relaxed text-muted-foreground sm:block">
          Changes save to your account as you make them.
        </p>
      </aside>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
        <header className="mb-5 pr-8">
          <h2 className="text-lg font-semibold tracking-tight">{current.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {current.description}
          </p>
        </header>
        {section === "profile" && <ProfileSection />}
        {section === "appearance" && <AppearanceSection />}
        {section === "voice" && <VoiceSection />}
        {section === "data" && <DataSection />}
        {section === "account" && <AccountSection onClose={onClose} />}
      </div>
    </div>
  );
}
