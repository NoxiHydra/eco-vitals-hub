import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/eco/AppShell";
import { MetricTrendChart } from "@/components/eco/MetricTrendChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEco } from "@/lib/eco/provider";
import { METRICS, METRIC_KEYS, formatMetric, type MetricKey } from "@/lib/eco/types";

const TITLE = "Vitals — log sleep, activity, hydration, heart rate & BMI";
const DESCRIPTION =
  "Log your daily Aurollis measurements, calculate BMI and review your history. Every entry feeds your personal baseline.";

export const Route = createFileRoute("/vitals")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: VitalsPage,
});

function bmiStatus(bmi: number) {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal weight";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function VitalsPage() {
  const { records, baseline, dataset, demoMode, upsertRecord, addBmi, clearRecords, clearBmi } =
    useEco();

  const [metric, setMetric] = useState<MetricKey>("steps");
  const [waterGoal, setWaterGoal] = useState(2500);
  const [form, setForm] = useState({
    date: todayIso(),
    sleepHours: "",
    steps: "",
    waterMl: "",
    restingHr: "",
    temperatureC: "",
    humidity: "",
  });
  const [bmiForm, setBmiForm] = useState({ age: "", heightCm: "", weightKg: "" });

  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

  function saveRecord() {
    if (demoMode) {
      toast.error("Demo Mode is on. Exit demo to log your own measurements.");
      return;
    }
    const parsed = {
      sleepHours: num(form.sleepHours),
      steps: num(form.steps),
      waterMl: num(form.waterMl),
      restingHr: num(form.restingHr),
    };
    const temperatureC = num(form.temperatureC);
    const humidity = num(form.humidity);
    if (
      !form.date ||
      [...Object.values(parsed), temperatureC, humidity].every((v) => v === undefined)
    ) {
      toast.error("Add a date and at least one measurement.");
      return;
    }
    if (
      [...Object.values(parsed), temperatureC, humidity].some(
        (value) => value !== undefined && !Number.isFinite(value),
      ) ||
      (humidity !== undefined && (humidity < 0 || humidity > 100))
    ) {
      toast.error("Enter valid measurements and humidity between 0 and 100%.");
      return;
    }
    const existing = records.find((record) => record.date === form.date);
    upsertRecord({
      ...existing,
      date: form.date,
      ...Object.fromEntries(Object.entries(parsed).filter(([, value]) => value !== undefined)),
      environment:
        temperatureC !== undefined || humidity !== undefined
          ? {
              ...existing?.environment,
              ...(temperatureC !== undefined && { temperatureC }),
              ...(humidity !== undefined && { humidity }),
              source: "manual",
            }
          : existing?.environment,
    });
    if (parsed.restingHr !== undefined && parsed.restingHr > 160) {
      toast.warning("That resting heart rate is very high — please re-measure while calm.");
    }
    if (parsed.waterMl !== undefined && parsed.waterMl < waterGoal) {
      toast.info(`Below your ${waterGoal} ml hydration goal for the day.`);
    }
    toast.success("Measurements saved. Your baseline has been recalculated.");
    setForm({
      ...form,
      sleepHours: "",
      steps: "",
      waterMl: "",
      restingHr: "",
      temperatureC: "",
      humidity: "",
    });
  }

  function saveBmi() {
    if (demoMode) {
      toast.error("Demo Mode is on. Exit demo to save your own records.");
      return;
    }
    const height = Number(bmiForm.heightCm);
    const weight = Number(bmiForm.weightKg);
    if (!height || !weight) {
      toast.error("Enter a valid height and weight.");
      return;
    }
    const bmi = Math.round((weight / (height / 100) ** 2) * 10) / 10;
    addBmi({
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      age: bmiForm.age ? Number(bmiForm.age) : undefined,
      heightCm: height,
      weightKg: weight,
      bmi,
      status: bmiStatus(bmi),
    });
    toast.success(`BMI ${bmi} — ${bmiStatus(bmi)}`);
  }

  const latest = records[records.length - 1];

  return (
    <AppShell title="Vitals" subtitle="Log your measurements and see how they change over time.">
      <div className="space-y-10">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {METRIC_KEYS.map((key) => (
            <div key={key} className="glass-panel p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {METRICS[key].label} today
              </p>
              <p className="mt-2 font-display text-2xl font-bold">
                {formatMetric(key, latest?.[key])}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Baseline{" "}
                {baseline.metrics[key]
                  ? formatMetric(key, baseline.metrics[key]!.baseline)
                  : "learning"}
              </p>
            </div>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section className="glass-panel p-6">
            <h2 className="text-xl font-bold">Log a day</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Leave a field empty to skip it. Saving the same date updates that day.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Date" id="date">
                <Input
                  id="date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </Field>
              <Field label="Sleep (hours)" id="sleep">
                <Input
                  id="sleep"
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.sleepHours}
                  onChange={(e) => setForm({ ...form, sleepHours: e.target.value })}
                />
              </Field>
              <Field label="Steps" id="steps">
                <Input
                  id="steps"
                  type="number"
                  min="0"
                  value={form.steps}
                  onChange={(e) => setForm({ ...form, steps: e.target.value })}
                />
              </Field>
              <Field label="Water intake (ml)" id="water">
                <Input
                  id="water"
                  type="number"
                  min="0"
                  value={form.waterMl}
                  onChange={(e) => setForm({ ...form, waterMl: e.target.value })}
                />
              </Field>
              <Field label="Resting heart rate (BPM)" id="hr">
                <Input
                  id="hr"
                  type="number"
                  min="0"
                  value={form.restingHr}
                  onChange={(e) => setForm({ ...form, restingHr: e.target.value })}
                />
              </Field>
              <Field label="Room temperature (°C, optional)" id="temp">
                <Input
                  id="temp"
                  type="number"
                  step="0.1"
                  value={form.temperatureC}
                  onChange={(e) => setForm({ ...form, temperatureC: e.target.value })}
                />
              </Field>
              <Field label="Humidity (%, optional)" id="humidity">
                <Input
                  id="humidity"
                  type="number"
                  value={form.humidity}
                  onChange={(e) => setForm({ ...form, humidity: e.target.value })}
                />
              </Field>
            </div>

            <div className="mt-6">
              <Label className="text-sm">Daily hydration goal: {waterGoal} ml</Label>
              <Slider
                className="mt-3"
                min={500}
                max={5000}
                step={100}
                value={[waterGoal]}
                onValueChange={([v]) => setWaterGoal(v ?? 2500)}
              />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={saveRecord}>Save measurements</Button>
              <Button
                variant="outline"
                onClick={() => {
                  clearRecords();
                  toast.success("Your logged days were cleared.");
                }}
              >
                Clear my logs
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Add your room temperature and humidity whenever you have a reading.
            </p>
          </section>

          <section className="glass-panel p-6">
            <h2 className="text-xl font-bold">BMI calculator</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <Field label="Age" id="age">
                <Input
                  id="age"
                  type="number"
                  value={bmiForm.age}
                  onChange={(e) => setBmiForm({ ...bmiForm, age: e.target.value })}
                />
              </Field>
              <Field label="Height (cm)" id="height">
                <Input
                  id="height"
                  type="number"
                  value={bmiForm.heightCm}
                  onChange={(e) => setBmiForm({ ...bmiForm, heightCm: e.target.value })}
                />
              </Field>
              <Field label="Weight (kg)" id="weight">
                <Input
                  id="weight"
                  type="number"
                  value={bmiForm.weightKg}
                  onChange={(e) => setBmiForm({ ...bmiForm, weightKg: e.target.value })}
                />
              </Field>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={saveBmi}>Calculate & save</Button>
              <Button
                variant="outline"
                onClick={() => {
                  clearBmi();
                  toast.success("BMI records cleared.");
                }}
              >
                Clear records
              </Button>
            </div>

            <h3 className="mt-8 font-display text-base font-bold">Saved BMI records</h3>
            {dataset.bmi.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No BMI records yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {dataset.bmi.slice(0, 6).map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm"
                  >
                    <span className="font-semibold">BMI {r.bmi}</span>
                    <span className="text-muted-foreground">{r.status}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(r.date).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              BMI is a rough population measure and says nothing about your personal baseline
              pattern on its own.
            </p>
          </section>
        </div>

        <section className="glass-panel p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">History</h2>
            <Tabs value={metric} onValueChange={(v) => setMetric(v as MetricKey)}>
              <TabsList className="h-auto w-full flex-wrap justify-start sm:h-9 sm:w-auto">
                {METRIC_KEYS.map((k) => (
                  <TabsTrigger key={k} value={k}>
                    {METRICS[k].label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <MetricTrendChart records={records} baseline={baseline} metric={metric} days={30} />
        </section>
      </div>
    </AppShell>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
