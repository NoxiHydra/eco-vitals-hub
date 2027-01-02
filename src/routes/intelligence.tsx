import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { AppShell } from "@/components/eco/AppShell";
import { AlertsPanel } from "@/components/eco/health/AlertsPanel";
import { BaselinePanel } from "@/components/eco/health/BaselinePanel";
import { CheckinPanel } from "@/components/eco/health/CheckinPanel";
import { HealthTabs } from "@/components/eco/health/HealthTabs";
import { RecapPanel } from "@/components/eco/health/RecapPanel";
import { ReportPanel } from "@/components/eco/health/ReportPanel";
import { SymptomPanel } from "@/components/eco/health/SymptomPanel";
import { VaultPanel } from "@/components/eco/health/VaultPanel";
import { buildBaselineInsights } from "@/lib/eco/health/analytics";
import { useHealth } from "@/lib/eco/health/provider";
import { isIntelligenceTab, type IntelligenceTab } from "@/lib/eco/health/tabs";
import { useEco } from "@/lib/eco/provider";

const TITLE = "Health Intelligence — check-ins, symptoms, report & document vault";
const DESCRIPTION =
  "Aurollis Health Intelligence brings your personal baseline, daily check-ins, weekly recap, symptom tracker, private document vault and a downloadable health report into one calm workspace.";

interface IntelligenceSearch {
  tab?: IntelligenceTab;
}

export const Route = createFileRoute("/intelligence")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): IntelligenceSearch => {
    const tab = isIntelligenceTab(search["tab"]) ? search["tab"] : undefined;
    return tab ? { tab } : {};
  },
  component: IntelligencePage,
});

function IntelligencePage() {
  const search = Route.useSearch();
  const { records, baseline, demoMode } = useEco();
  const { ready, syncing, storageMode, notifications } = useHealth();
  const active: IntelligenceTab = search.tab ?? "baseline";
  const overview = useMemo(() => buildBaselineInsights(records, baseline), [records, baseline]);

  const storageLabel =
    storageMode === "account"
      ? syncing
        ? "Syncing account…"
        : "Synced to your account"
      : "Saved on this device";

  return (
    <AppShell
      title="Health Intelligence"
      subtitle="Check-ins, symptoms, records and documents in one place — all compared with your own baseline, never against anyone else."
      meta={
        <span className="glass-chip inline-block rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground">
          {storageLabel}
        </span>
      }
    >
      <div className="flex flex-col gap-5">
        <HealthTabs active={active} alertCount={notifications.length} />

        {demoMode ? (
          <p className="glass-tile p-4 text-sm leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Demo Mode is on.</span> The baseline,
            recap and report use simulated readings. Check-ins, symptoms and documents are still
            your real entries.
          </p>
        ) : null}

        {!ready ? (
          <p className="glass-panel p-6 text-sm text-muted-foreground">
            Loading your health records…
          </p>
        ) : (
          <>
            {active === "baseline" ? <BaselinePanel overview={overview} /> : null}
            {active === "checkin" ? <CheckinPanel /> : null}
            {active === "recap" ? <RecapPanel /> : null}
            {active === "symptoms" ? <SymptomPanel /> : null}
            {active === "reports" ? <ReportPanel /> : null}
            {active === "vault" ? <VaultPanel /> : null}
            {active === "alerts" ? <AlertsPanel /> : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
