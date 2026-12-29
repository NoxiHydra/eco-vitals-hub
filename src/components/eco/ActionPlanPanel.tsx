import { Clock, Eye, PhoneCall, Zap } from "lucide-react";

import { buildActionPlan } from "@/lib/eco/actions";
import type { PatternResult } from "@/lib/eco/patterns";

const SECTIONS = [
  { key: "now", title: "Now", icon: Zap, hint: "Reasonable to do right away" },
  { key: "today", title: "Today", icon: Clock, hint: "Worth paying attention to" },
  { key: "monitor", title: "Monitor", icon: Eye, hint: "Keep watching these signals" },
  {
    key: "seekHelp",
    title: "When to seek help",
    icon: PhoneCall,
    hint: "Talk to someone you trust",
  },
] as const;

export function ActionPlanPanel({ pattern }: { pattern: PatternResult }) {
  const plan = buildActionPlan(pattern);

  return (
    <section aria-label="Suggested next steps" className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map(({ key, title, icon: Icon, hint }) => (
          <article
            key={key}
            className={`p-5 ${
              key === "seekHelp" ? "mesh-card mesh-frost mesh-status-important" : "glass-panel"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-9 place-items-center rounded-full ${
                  key === "seekHelp"
                    ? "bg-status-important-soft text-status-important"
                    : "bg-accent text-accent-foreground"
                }`}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <div>
                <h3 className="font-display text-base font-medium tracking-tight">{title}</h3>
                <p className="text-xs text-muted-foreground">{hint}</p>
              </div>
            </div>
            <ul className="mt-3.5 space-y-2 text-sm leading-relaxed text-muted-foreground">
              {plan[key].map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p className="glass-tile p-4 text-sm leading-relaxed text-muted-foreground">
        {plan.disclaimer} Aurollis never prescribes medication or treatment. Consider speaking with
        a healthcare professional if this persists or concerns you.
      </p>
    </section>
  );
}
