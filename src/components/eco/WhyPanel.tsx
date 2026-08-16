import { HelpCircle } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PatternResult } from "@/lib/eco/patterns";
import { METRICS } from "@/lib/eco/types";

export function WhyPanel({
  open,
  onOpenChange,
  pattern,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pattern: PatternResult;
}) {
  const withData = pattern.changes;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            Why EcoVitals flagged this
          </DialogTitle>
          <DialogDescription>
            Everything below is a comparison between your recent days and your own
            historical baseline.
          </DialogDescription>
        </DialogHeader>

        <section className="mt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            What changed
          </h3>
          <ul className="mt-3 space-y-2">
            {withData.map((c) => {
              const meta = METRICS[c.key];
              const dev = c.baselineDetail.deviationPct;
              const verb = dev >= 0 ? "increased" : "decreased";
              return (
                <li
                  key={c.key}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3"
                >
                  <span className="font-semibold">
                    {meta.label} {Math.abs(dev) < 2 ? "stayed level" : `${verb} by ${Math.abs(dev).toFixed(1)}%`}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {c.baselineDetail.baseline.toFixed(meta.decimals)} →{" "}
                    {c.baselineDetail.recent.toFixed(meta.decimals)} {meta.unit}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            What contributed most
          </h3>
          <ul className="mt-3 space-y-3">
            {withData
              .filter((c) => c.contribution > 0.01)
              .map((c) => (
                <li key={c.key}>
                  <div className="flex justify-between text-sm font-semibold">
                    <span>{c.label}</span>
                    <span>{Math.round(c.contribution * 100)}% of the signal</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: `${Math.max(3, c.contribution * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            {withData.every((c) => c.contribution <= 0.01) ? (
              <li className="text-sm text-muted-foreground">
                No signal moved outside your personal range, so nothing contributed
                to a change.
              </li>
            ) : null}
          </ul>
        </section>

        <section className="mt-6 rounded-xl border border-border bg-secondary/60 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <HelpCircle className="size-4" aria-hidden /> What we don&apos;t know
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              These measurements alone cannot determine the cause of the change.
            </li>
            <li>
              Travel, exams, stress, heat, caffeine, a late night, a hard workout
              or a passing infection can all produce this pattern.
            </li>
            <li>
              EcoVitals does not measure symptoms, medication, mood, or context
              unless you record it.
            </li>
            <li>This does not indicate a diagnosis.</li>
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}