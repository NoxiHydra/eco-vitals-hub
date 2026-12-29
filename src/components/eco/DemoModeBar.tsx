import { FlaskConical, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEMO_STAGES } from "@/lib/eco/demo";
import { useEco } from "@/lib/eco/provider";

export function DemoModeBar() {
  const { demoMode, demoStage, enableDemo, setDemoStage, disableDemo, resetDemo } = useEco();

  if (!demoMode) {
    return (
      <div className="demo-bar">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-7 lg:px-9">
          <span className="frost-icon size-7">
            <FlaskConical className="size-3.5" aria-hidden />
          </span>
          <p className="text-[13px] text-muted-foreground">
            Explore the dashboard with sample data.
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
    <div className="demo-bar demo-bar-active">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-3 px-4 py-3 sm:px-7 lg:flex-row lg:items-center lg:px-9">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-status-change-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-status-change">
            <FlaskConical className="size-3" aria-hidden />
            Demo · simulated data
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 lg:ml-2">
          {DEMO_STAGES.map((stage, i) => (
            <div key={stage.id} className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={stage.id === demoStage ? "default" : "secondary"}
                onClick={() => setDemoStage(stage.id)}
                className={stage.id === demoStage ? "" : i < activeIndex ? "opacity-60" : ""}
              >
                <span
                  className={`grid size-5 place-items-center rounded-full text-[10px] font-semibold ${
                    stage.id === demoStage
                      ? "bg-primary-foreground/15"
                      : i < activeIndex
                        ? "bg-foreground/10 text-foreground"
                        : "bg-foreground/10 text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                {stage.label.split("·")[1]?.trim() ?? stage.label}
              </Button>
              {i < DEMO_STAGES.length - 1 ? (
                <span
                  className={`hidden h-px w-4 sm:inline-block ${
                    i < activeIndex ? "bg-foreground/35" : "bg-foreground/12"
                  }`}
                  aria-hidden
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5 lg:ml-auto">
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
