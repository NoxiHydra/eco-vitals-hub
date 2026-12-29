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
 * The Aurollis mark — the four-petal glass pinwheel cropped from the brand
 * logo. The dark-surface asset is used as-is; on the light canvas a re-shaded
 * copy of the same mark keeps the petals legible (CSS shows one at a time).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("logo-mark", className)}>
      <img
        src="/aurollis-mark.png"
        alt=""
        width={320}
        height={320}
        draggable={false}
        className="logo-mark-img logo-mark-img-dark"
      />
      <img
        src="/aurollis-mark-on-light.png"
        alt=""
        width={320}
        height={320}
        draggable={false}
        className="logo-mark-img logo-mark-img-light"
      />
    </span>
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
