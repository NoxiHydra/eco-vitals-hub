import { Download, FileJson, FileText, Loader2, ShieldCheck } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { useHealth } from "@/lib/eco/health/provider";
import {
  buildHealthReportData,
  buildReportJson,
  buildReportSections,
  createHealthReportPdf,
  reportFilename,
} from "@/lib/eco/health/report";
import { useEco } from "@/lib/eco/provider";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function SectionBody({ lines }: { lines: string[] }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flush = () => {
    if (bullets.length === 0) return;
    const items = bullets;
    bullets = [];
    blocks.push(
      <ul key={`list-${blocks.length}`} className="flex flex-col gap-1.5">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2 text-sm leading-relaxed">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/50" />
            <span>{item}</span>
          </li>
        ))}
      </ul>,
    );
  };

  lines.forEach((line, index) => {
    if (line.startsWith("• ")) {
      bullets.push(line.slice(2));
      return;
    }
    flush();
    if (line.startsWith("  ")) {
      blocks.push(
        <p key={index} className="pl-4 text-xs leading-relaxed text-muted-foreground">
          {line.trim()}
        </p>,
      );
    } else if (line.endsWith(":")) {
      blocks.push(
        <p
          key={index}
          className="pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        >
          {line}
        </p>,
      );
    } else {
      blocks.push(
        <p key={index} className="text-sm leading-relaxed">
          {line}
        </p>,
      );
    }
  });
  flush();

  return <div className="flex flex-col gap-1.5">{blocks}</div>;
}

export function ReportPanel() {
  const { records, baseline, pattern, demoMode } = useEco();
  const { checkins, symptoms, documents, storageMode, syncing } = useHealth();
  const { profile, user } = useAuth();
  const [busy, setBusy] = useState<"pdf" | "json" | null>(null);

  const ownerLabel =
    profile?.displayName || profile?.username || user?.email?.split("@")[0] || "Aurollis user";

  const data = useMemo(
    () =>
      buildHealthReportData({
        records,
        baseline,
        pattern,
        checkins,
        symptoms,
        documents,
        ownerLabel,
        dataSource: storageMode === "account" ? "account" : "device",
        demoMode,
      }),
    [records, baseline, pattern, checkins, symptoms, documents, ownerLabel, storageMode, demoMode],
  );
  const sections = useMemo(() => buildReportSections(data), [data]);

  async function downloadPdf() {
    if (busy) return;
    setBusy("pdf");
    try {
      const { blob, filename, pageCount } = await createHealthReportPdf(data);
      downloadBlob(blob, filename);
      toast.success(`Report downloaded · ${pageCount} page${pageCount === 1 ? "" : "s"}.`);
    } catch (error) {
      console.error("[v0] health report pdf failed", error);
      toast.error("Couldn't build the PDF. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function downloadJson() {
    if (busy) return;
    setBusy("json");
    try {
      const json = buildReportJson(data);
      downloadBlob(
        new Blob([json], { type: "application/json" }),
        reportFilename(data.generatedAt).replace(/\.pdf$/, ".json"),
      );
      toast.success("Structured summary downloaded.");
    } catch (error) {
      console.error("[v0] health report json failed", error);
      toast.error("Couldn't build the summary file. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const generated = data.generatedAt.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section aria-labelledby="report-heading" className="flex flex-col gap-4">
      <header className="glass-panel relative p-5 sm:p-6">
        <div className="relative flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
          <div className="min-w-0 max-w-2xl">
            <h2 id="report-heading" className="font-display text-2xl font-medium tracking-tight">
              Health report
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              One calm document that brings together your baseline, recent trends, detected pattern,
              check-in notes, symptoms and document list — something concrete to bring to an
              appointment.
            </p>
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" aria-hidden />
              Built entirely in your browser. Nothing is uploaded or emailed anywhere.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Button
              size="lg"
              onClick={() => void downloadPdf()}
              disabled={busy !== null || syncing}
            >
              {busy === "pdf" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Download className="size-4" aria-hidden />
              )}
              Download PDF
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={downloadJson}
              disabled={busy !== null || syncing}
            >
              {busy === "json" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <FileJson className="size-4" aria-hidden />
              )}
              JSON summary
            </Button>
          </div>
        </div>
        {demoMode ? (
          <p className="relative mt-4 rounded-2xl bg-status-change-soft px-4 py-3 text-sm leading-relaxed text-status-change">
            Demo Mode is on. The report will be labelled as simulated readings so it is never
            mistaken for your real history.
          </p>
        ) : null}
        {syncing ? (
          <p className="relative mt-4 text-sm text-muted-foreground">
            Loading your account records before the report is ready…
          </p>
        ) : null}
      </header>

      <article className="glass-panel relative p-5 sm:p-7" aria-label="Report preview">
        <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground">
              <FileText className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-display text-xl font-medium tracking-tight">
                Aurollis personal health report
              </p>
              <p className="text-xs text-muted-foreground">
                {ownerLabel} · {generated} · Last {data.rangeDays} days ·{" "}
                {data.demoMode
                  ? "Demo mode (simulated)"
                  : data.dataSource === "account"
                    ? "Signed-in account data"
                    : "Data stored on this device"}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Preview
          </span>
        </div>

        <div className="relative mt-6 flex flex-col gap-7">
          {sections.map((section) => (
            <section key={section.heading}>
              <h3 className="font-display text-lg font-medium tracking-tight">{section.heading}</h3>
              <div className="mt-2">
                <SectionBody lines={section.lines} />
              </div>
            </section>
          ))}
        </div>
      </article>
    </section>
  );
}
