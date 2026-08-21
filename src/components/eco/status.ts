import type { PatternStatus } from "@/lib/eco/patterns";

export const statusStyles: Record<
  PatternStatus,
  { text: string; bg: string; border: string; dot: string; chip: string; label: string }
> = {
  insufficient: {
    text: "text-muted-foreground",
    bg: "bg-muted",
    border: "border-border",
    dot: "bg-muted-foreground",
    chip: "bg-muted text-muted-foreground",
    label: "Learning",
  },
  normal: {
    text: "text-status-normal",
    bg: "bg-status-normal-soft",
    border: "border-status-normal/30",
    dot: "bg-status-normal",
    chip: "bg-status-normal-soft text-status-normal",
    label: "Consistent",
  },
  change: {
    text: "text-status-change",
    bg: "bg-status-change-soft",
    border: "border-status-change/35",
    dot: "bg-status-change",
    chip: "bg-status-change-soft text-status-change",
    label: "Change detected",
  },
  important: {
    text: "text-status-important",
    bg: "bg-status-important-soft",
    border: "border-status-important/35",
    dot: "bg-status-important",
    chip: "bg-status-important-soft text-status-important",
    label: "Persistent change",
  },
};

export const levelChip: Record<string, string> = {
  normal: "bg-status-normal-soft text-status-normal",
  mild: "bg-status-change-soft text-status-change",
  significant: "bg-status-important-soft text-status-important",
  recovering: "bg-accent text-accent-foreground",
};
