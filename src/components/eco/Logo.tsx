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
 * The Aurollis mark: an arch "A" wrapped by an orbit and a heartbeat trace.
 * Gradient stops run lavender -> periwinkle -> sky so it reads on both themes.
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  const archId = `${id}-arch`;
  const ringId = `${id}-ring`;

  return (
    <svg
      viewBox="0 0 120 112"
      aria-hidden="true"
      focusable="false"
      className={cn("w-auto shrink-0", className)}
    >
      <defs>
        <linearGradient id={archId} x1="18" y1="10" x2="100" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e2c8ff" />
          <stop offset="0.42" stopColor="#9c86ff" />
          <stop offset="0.78" stopColor="#5f9dff" />
          <stop offset="1" stopColor="#63dcff" />
        </linearGradient>
        <linearGradient id={ringId} x1="6" y1="88" x2="114" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f0dcff" />
          <stop offset="0.5" stopColor="#8f8bff" />
          <stop offset="1" stopColor="#6fd3ff" />
        </linearGradient>
      </defs>

      <g transform="rotate(-18 60 64)" opacity="0.92">
        <ellipse
          cx="60"
          cy="64"
          rx="56"
          ry="19"
          fill="none"
          stroke={`url(#${ringId})`}
          strokeWidth="5"
        />
      </g>

      <path
        d="M60 13c3.6 0 6.6 2 8.4 5.2L106 97H81.5L60 50.5 38.5 97H14L51.6 18.2C53.4 15 56.4 13 60 13Z"
        fill={`url(#${archId})`}
      />

      <path
        d="M8 80c30 14 72 8 104-30"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="6"
        strokeLinecap="round"
      />

      <path
        d="M90 8l3.6 9.4L103 21l-9.4 3.6L90 34l-3.6-9.4L77 21l9.4-3.6L90 8Z"
        fill="#d9c9ff"
      />

      <path
        d="M36 73h11l5-12.5 6 25 6-19.5 5 7h15"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.95"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
          <span
            className={cn(
              "logo-tagline hidden leading-tight sm:block",
              TAGLINE_CLASSES[size],
            )}
          >
            Understand Your Health. Earlier.
          </span>
        ) : null}
      </span>
    </span>
  );
}
