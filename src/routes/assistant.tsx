import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Activity, Loader2, Mic, Send, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/eco/AppShell";
import { RichText } from "@/components/eco/RichText";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { buildAiContext } from "@/lib/eco/aiContext";
import { askAssistant } from "@/lib/eco/assistant.functions";
import { useEco } from "@/lib/eco/provider";
import {
  speak,
  startVoiceCapture,
  stopSpeaking,
  transcribeBlob,
  voiceCaptureSupported,
  type VoiceCaptureHandle,
} from "@/lib/eco/voice";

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
  "What changed this week?",
  "Compare me with my baseline",
  "Why did my status change?",
  "What's my biggest change?",
  "What should I monitor?",
];

interface Msg {
  role: "user" | "assistant";
  content: string;
}

type VoiceState = "idle" | "listening" | "transcribing";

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

  // Voice input: record → server-side Whisper transcription → normal send.
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [heard, setHeard] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const captureRef = useRef<VoiceCaptureHandle | null>(null);
  /** Keeps the chat scrolled to the newest message inside its own panel. */
  const chatRef = useRef<HTMLOListElement | null>(null);
  /** True when the in-flight question came from the microphone. */
  const voiceOriginRef = useRef(false);
  const lastReplyRef = useRef("");

  useEffect(() => {
    setVoiceSupported(voiceCaptureSupported());
    return () => {
      captureRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async (question: string) => {
      const history: Msg[] = [
        ...messages.filter((m, i) => i > 0),
        { role: "user", content: question },
      ];
      const context = buildAiContext({ records, baseline, pattern, demoMode });
      return ask({ data: { context, messages: history } });
    },
    onSuccess: (result) => {
      const content =
        result.error ?? result.reply ?? "The assistant could not respond. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", content }]);
      // Speak only successful answers to voice-asked questions — never errors.
      if (!result.error && result.reply) {
        lastReplyRef.current = result.reply;
        if (voiceOriginRef.current) {
          setSpeaking(true);
          speak(result.reply, () => setSpeaking(false));
        }
      }
      voiceOriginRef.current = false;
    },
    onError: (error) => {
      // The real reason belongs in the console even when the UI stays friendly.
      console.error("[assistant] request failed:", error);
      voiceOriginRef.current = false;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Something went wrong reaching the assistant. Please try again.",
        },
      ]);
    },
  });

  useEffect(() => {
    const list = chatRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, mutation.isPending]);

  function send(question: string, viaVoice = false) {
    const trimmed = question.trim();
    if (!trimmed || mutation.isPending) return;
    voiceOriginRef.current = viaVoice;
    stopSpeaking();
    setSpeaking(false);
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    mutation.mutate(trimmed);
  }

  async function handleAudio(blob: Blob) {
    setVoiceState("transcribing");
    const outcome = await transcribeBlob(blob, "en");
    setVoiceState("idle");
    if (!outcome.ok) {
      toast.error(outcome.error);
      return;
    }
    if (!outcome.transcript) {
      toast.error("I couldn't understand that. Please try again.");
      return;
    }
    setHeard(outcome.transcript);
    send(outcome.transcript, true);
  }

  async function toggleVoice() {
    if (voiceState === "listening") {
      // Second tap: stop recording now and transcribe what was captured.
      captureRef.current?.finish();
      return;
    }
    if (voiceState !== "idle") return;
    if (!voiceCaptureSupported()) {
      setVoiceSupported(false);
      toast.error(
        "Voice recording isn't supported in this browser. Please use a supported browser or type your message instead.",
      );
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setVoiceState("listening");
    const handle = await startVoiceCapture({
      onAudio: (blob) => {
        captureRef.current = null;
        void handleAudio(blob);
      },
      onEmpty: () => {
        captureRef.current = null;
        setVoiceState("idle");
        toast.error("I couldn't understand that. Please try again.");
      },
      onError: (_code, message) => {
        captureRef.current = null;
        setVoiceState("idle");
        toast.error(message);
      },
    });
    if (!handle) {
      setVoiceState("idle");
      return;
    }
    captureRef.current = handle;
  }

  function toggleSpeech() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const last = [...messages].reverse().find((m) => m.role === "assistant");
    const text = lastReplyRef.current || last?.content || "";
    if (!text) return;
    setSpeaking(true);
    speak(text, () => setSpeaking(false));
  }

  return (
    <AppShell
      title="AI assistant"
      subtitle="Grounded in your own EcoVitals 2.0 data. It interprets your baseline and deviations — it does not invent numbers and does not diagnose."
      header={
        <div className="eco-fade-up relative mb-8 text-center sm:text-left">
          <div
            className="pointer-events-none absolute -top-6 left-1/2 h-40 w-[36rem] max-w-full -translate-x-1/2 rounded-full bg-primary/10 blur-3xl sm:left-24 sm:translate-x-0"
            aria-hidden
          />
          <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
            <span className="brand-gradient-bg grid size-14 shrink-0 place-items-center rounded-2xl text-primary-foreground shadow-soft">
              <Sparkles className="size-7" aria-hidden />
              <span className="sr-only">AI</span>
            </span>
            <div>
              <p className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.28em] text-primary sm:justify-start">
                <Activity className="size-3.5" aria-hidden />
                AI Assistant
              </p>
              <h1 className="mt-2 text-3xl font-bold leading-[1.1] tracking-tight sm:text-[2.6rem]">
                Your health data, <span className="brand-gradient-text">explained.</span>
              </h1>
              <p className="mx-auto mt-3 max-w-2xl leading-[1.75] text-muted-foreground sm:mx-0">
                Ask about your personal patterns, changes, and baseline.
              </p>
            </div>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="glass-panel flex h-[34rem] flex-col p-6">
          <ol
            ref={chatRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-2 scroll-smooth"
            aria-live="polite"
          >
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
                Thinking…
              </li>
            ) : null}
          </ol>

          {voiceState !== "idle" || heard ? (
            <p className="mt-4 text-xs text-muted-foreground" aria-live="polite">
              {voiceState === "listening"
                ? "Listening… tap the mic again to stop."
                : voiceState === "transcribing"
                  ? "Transcribing…"
                  : null}
              {heard ? <span className="block">Heard: “{heard}”</span> : null}
            </p>
          ) : null}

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
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <Button
              type="button"
              variant={voiceState === "listening" ? "default" : "outline"}
              onClick={() => void toggleVoice()}
              disabled={mutation.isPending || voiceState === "transcribing"}
              aria-label={voiceState === "listening" ? "Stop recording" : "Ask by voice"}
              title={
                voiceSupported
                  ? voiceState === "listening"
                    ? "Stop recording"
                    : "Ask by voice"
                  : "Voice is unavailable in this browser"
              }
            >
              {voiceState === "listening" ? (
                <Square className="size-4" aria-hidden />
              ) : voiceState === "transcribing" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Mic className="size-4" aria-hidden />
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={toggleSpeech}
              aria-label={speaking ? "Stop speaking" : "Read the last answer aloud"}
              title={speaking ? "Stop speaking" : "Read the last answer aloud"}
            >
              {speaking ? (
                <VolumeX className="size-4" aria-hidden />
              ) : (
                <Volume2 className="size-4" aria-hidden />
              )}
            </Button>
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
            <h2 className="font-display text-base font-bold text-foreground">What it can see</h2>
            <p className="mt-2">
              {records.length} logged day{records.length === 1 ? "" : "s"}, your personal baseline
              windows, per-metric deviations and the current pattern ({pattern.strengthLabel}{" "}
              signal).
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
