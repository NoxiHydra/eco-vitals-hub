import { FlaskConical, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEMO_STAGES } from "@/lib/eco/demo";
import { useEco } from "@/lib/eco/provider";

export function DemoModeBar() {
  const { demoMode, demoStage, enableDemo, setDemoStage, disableDemo, resetDemo } =
    useEco();

  if (!demoMode) {
    return (
      <div className="border-b border-border bg-secondary/40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
            <FlaskConical className="size-4" aria-hidden />
          </span>
          <p className="text-sm text-muted-foreground">
            Presenting EcoVitals 2.0? Demo Mode loads a realistic simulated history.
          </p>
          <Button size="sm" className="ml-auto" onClick={() => enableDemo("baseline")}>
            Start Demo Mode
          </Button>
        </div>
      </div>
    );
  }

  const activeIndex = DEMO_STAGES.findIndex((s) => s.id === demoStage);

  return (
    <div className="border-b border-status-change/30 bg-status-change-soft/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-status-change px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
            <FlaskConical className="size-3" aria-hidden />
            Demo · simulated data
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 lg:ml-2">
          {DEMO_STAGES.map((stage, i) => (
            <div key={stage.id} className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={stage.id === demoStage ? "default" : "outline"}
                onClick={() => setDemoStage(stage.id)}
                className={
                  stage.id === demoStage
                    ? ""
                    : i < activeIndex
                      ? "opacity-60"
                      : ""
                }
              >
                <span
                  className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${
                    stage.id === demoStage
                      ? "bg-primary-foreground/20"
                      : i < activeIndex
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                {stage.label.split("·")[1]?.trim() ?? stage.label}
              </Button>
              {i < DEMO_STAGES.length - 1 ? (
                <span
                  className={`hidden h-px w-4 sm:inline-block ${i < activeIndex ? "bg-primary/40" : "bg-border"}`}
                  aria-hidden
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 lg:ml-auto">
          <Button size="sm" variant="ghost" onClick={resetDemo}>
            <RotateCcw className="size-4" aria-hidden /> Reset
          </Button>
          <Button size="sm" variant="ghost" onClick={disableDemo}>
            Exit demo
          </Button>
        </div>
      </div>
    </div>
  );
}
