import { useId } from "react";

import { cn } from "@/lib/utils";

type LogoSize = "sm" | "md" | "lg";

const MARK_CLASSES: Record<LogoSize, string> = {
  sm: "h-8",
  md: "h-11",
  lg: "h-16",
};

const WORD_CLASSES: Record<LogoSize, string> = {
  sm: "text-[1.75rem]",
  md: "text-[2.35rem]",
  lg: "text-[3.4rem]",
};

const TAGLINE_CLASSES: Record<LogoSize, string> = {
  sm: "text-[8.5px]",
  md: "text-[10px]",
  lg: "text-[12px]",
};

/**
 * One ribbon petal of the Aurollis mark: a rounded L whose outer bend is an
 * arc. The other three petals are 90-degree rotations of this path.
 */
const PETAL_PATH =
  "M13.8 9H54.5a3.3 3.3 0 0 1 3.3 3.3v30.2a13.3 13.3 0 0 1-13.3 13.3H13.8a3.3 3.3 0 0 1-3.3-3.3V38.6a3.3 3.3 0 0 1 3.3-3.3h21.4q3.1 0 3.1-3.1V12.3A3.3 3.3 0 0 1 41.6 9Z";

const PETAL_ANGLES = [0, 90, 180, 270] as const;

/**
 * The Aurollis mark: four gradient ribbon petals turning around an open
 * centre. Colours come from the logo tokens so the mark stays legible on both
 * the light and dark surfaces; the background is always transparent.
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  const petalId = `${id}-petal`;

  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      className={cn("w-auto shrink-0", className)}
    >
      <defs>
        <linearGradient id={petalId} x1="56" y1="10" x2="12" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--logo-mark-tint)" />
          <stop offset="0.5" stopColor="var(--logo-mark-tint-soft)" />
          <stop offset="1" stopColor="var(--logo-mark-light)" />
        </linearGradient>
      </defs>
      {PETAL_ANGLES.map((angle) => (
        <path
          key={angle}
          d={PETAL_PATH}
          fill={`url(#${petalId})`}
          transform={angle === 0 ? undefined : `rotate(${angle} 60 60)`}
        />
      ))}
    </svg>
  );
}

/**
 * Full lockup: mark + script wordmark + tagline. The wordmark renders in the
 * brand script font (Sacramento) with a gradient fill from the theme tokens.
 */
export function Logo({
  size = "md",
  markOnly = false,
  showTagline = true,
  className,
}: {
  size?: LogoSize;
  markOnly?: boolean;
  showTagline?: boolean;
  className?: string;
}) {
  if (markOnly) return <LogoMark className={cn(MARK_CLASSES[size], className)} />;

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={MARK_CLASSES[size]} />
      <span className="flex min-w-0 flex-col">
        <span className={cn("logo-wordmark", WORD_CLASSES[size])}>aurollis</span>
        {showTagline ? (
          <span className={cn("logo-tagline hidden leading-tight sm:block", TAGLINE_CLASSES[size])}>
            Understand Your Health. Earlier.
          </span>
        ) : null}
      </span>
    </span>
  );
}
