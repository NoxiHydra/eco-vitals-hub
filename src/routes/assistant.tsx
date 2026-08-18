import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/eco/AppShell";
import { RichText } from "@/components/eco/RichText";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { buildAiContext } from "@/lib/eco/aiContext";
import { askAssistant } from "@/lib/eco/assistant.functions";
import { useEco } from "@/lib/eco/provider";

const TITLE = "AI assistant — ask about your EcoVitals pattern";
const DESCRIPTION =
  "Ask the EcoVitals assistant about your own baseline and recent changes. It interprets your real data and never diagnoses.";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: AssistantPage,
});

const SUGGESTIONS = [
  "What changed for me this week?",
  "Why does EcoVitals think something is off?",
  "What should I watch over the next few days?",
  "How does my sleep compare with my own baseline?",
];

interface Msg {
  role: "user" | "assistant";
  content: string;
}

function AssistantPage() {
  const { records, baseline, pattern, demoMode } = useEco();
  const ask = useServerFn(askAssistant);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hi! I read your EcoVitals data — your personal baseline, recent deviations and the detected pattern. Ask me what changed or what to watch. I explain patterns; I don't diagnose.",
    },
  ]);

  const mutation = useMutation({
    mutationFn: async (question: string) => {
      const history: Msg[] = [...messages.filter((m, i) => i > 0), { role: "user", content: question }];
      const context = buildAiContext({ records, baseline, pattern, demoMode });
      return ask({ data: { context, messages: history } });
    },
    onSuccess: (result) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            result.error ??
            result.reply ??
            "The assistant could not respond. Please try again.",
        },
      ]);
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong reaching the assistant. Please try again." },
      ]);
    },
  });

  function send(question: string) {
    const trimmed = question.trim();
    if (!trimmed || mutation.isPending) return;
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    mutation.mutate(trimmed);
  }

  return (
    <AppShell
      title="AI assistant"
      subtitle="Grounded in your own EcoVitals 2.0 data. It interprets your baseline and deviations — it does not invent numbers and does not diagnose."
    >
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="glass-panel flex min-h-[28rem] flex-col p-6">
          <ol className="flex-1 space-y-4" aria-live="polite">
            {messages.map((m, i) => (
              <li
                key={i}
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "ml-auto bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                }`}
              >
                <RichText text={m.content} />
              </li>
            ))}
            {mutation.isPending ? (
              <li className="max-w-[85%] rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
                Reading your baseline…
              </li>
            ) : null}
          </ol>

          <form
            className="mt-5 flex items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your pattern…"
              rows={2}
              className="resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <Button type="submit" disabled={mutation.isPending} aria-label="Send question">
              <Send className="size-4" aria-hidden />
            </Button>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="glass-panel p-5">
            <h2 className="font-display text-base font-bold">Try asking</h2>
            <ul className="mt-3 space-y-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    className="w-full rounded-lg border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="glass-panel p-5 text-sm text-muted-foreground">
            <h2 className="font-display text-base font-bold text-foreground">
              What it can see
            </h2>
            <p className="mt-2">
              {records.length} logged day{records.length === 1 ? "" : "s"}, your personal
              baseline windows, per-metric deviations and the current pattern
              ({pattern.strengthLabel} signal).
            </p>
            {demoMode ? (
              <p className="mt-2 font-semibold text-foreground">
                Demo Mode is on — answers describe simulated data.
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}