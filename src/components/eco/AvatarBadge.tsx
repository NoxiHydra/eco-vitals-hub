import { useState } from "react";

import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-9 text-sm",
  md: "size-12 text-base",
  lg: "size-20 text-2xl",
} as const;

export type AvatarSize = keyof typeof SIZES;

/**
 * Profile photo with an initial fallback. The fallback also takes over when the
 * stored image URL fails to load (for example after the photo was removed).
 */
export function AvatarBadge({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null | undefined;
  name?: string | null | undefined;
  size?: AvatarSize;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (showImage && src) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFailedSrc(src)}
        className={cn("shrink-0 rounded-full object-cover", SIZES[size], className)}
      />
    );
  }

  const initial = (name ?? "").trim().charAt(0).toUpperCase() || "A";
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-primary/15 font-bold text-primary",
        SIZES[size],
        className,
      )}
    >
      {initial}
    </span>
  );
}
