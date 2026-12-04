import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/eco/AppShell";
import { DashboardOverview } from "@/components/eco/DashboardOverview";
import { useEco } from "@/lib/eco/provider";

const TITLE = "EcoVitals 2.0 — Your personal health baseline & early-warning system";
const DESCRIPTION =
  "EcoVitals 2.0 learns your personal health baseline, detects meaningful changes, explains what changed and suggests safe next steps.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: Index,
});

function Index() {
  const { hydrated } = useEco();

  return (
    <AppShell title="Your health at a glance" subtitle="A simple view of your latest measurements.">
      {!hydrated ? (
        <div className="glass-panel h-56 animate-pulse" aria-hidden />
      ) : (
        <DashboardOverview />
      )}
    </AppShell>
  );
}
