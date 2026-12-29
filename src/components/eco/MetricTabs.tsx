import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { METRICS, METRIC_KEYS, type MetricKey } from "@/lib/eco/types";

/**
 * Metric switcher styled like the dashboard's waveform tabs: quiet labels with
 * a single dot marking the active metric instead of a boxed pill group.
 */
export function MetricTabs({
  value,
  onValueChange,
}: {
  value: MetricKey;
  onValueChange: (metric: MetricKey) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as MetricKey)}>
      <TabsList
        aria-label="Metric"
        className="h-auto max-w-full flex-wrap justify-start gap-x-5 gap-y-1 rounded-none bg-transparent p-0"
      >
        {METRIC_KEYS.map((key) => (
          <TabsTrigger
            key={key}
            value={key}
            className="relative rounded-none px-0.5 pb-2 pt-0.5 text-[13px] font-medium text-muted-foreground shadow-none transition-colors after:absolute after:bottom-0 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-current after:opacity-0 after:transition-opacity hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:opacity-100"
          >
            {METRICS[key].label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
