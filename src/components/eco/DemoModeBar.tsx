import { FlaskConical, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEMO_STAGES } from "@/lib/eco/demo";
import { useEco } from "@/lib/eco/provider";

export function DemoModeBar() {
  const { demoMode, demoStage, enableDemo, setDemoStage, disableDemo, resetDemo } =
    useEco();

  if (!demoMode) {
    return (
      <div className="border-b border-border bg-secondary/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <FlaskConical className="size-4 text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">
            Presenting EcoVitals? Demo Mode loads a realistic simulated history.
          </p>
          <Button size="sm" className="ml-auto" onClick={() => enableDemo("baseline")}>
            Start Demo Mode
          </Button>
        </div>
      </div>
    );
  }

  const active = DEMO_STAGES.find((s) => s.id === demoStage);

  return (
    <div className="border-b border-status-change/40 bg-status-change-soft">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-status-change px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
            Demo · simulated data
          </span>
          <span className="text-sm text-muted-foreground">{active?.description}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {DEMO_STAGES.map((stage) => (
            <Button
              key={stage.id}
              size="sm"
              variant={stage.id === demoStage ? "default" : "outline"}
              onClick={() => setDemoStage(stage.id)}
            >
              {stage.label}
            </Button>
          ))}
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