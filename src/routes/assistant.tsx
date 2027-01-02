import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { AudioLines, Loader2, Mic, Send, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAccountDialog } from "@/components/eco/AccountDialog";
import { AppShell } from "@/components/eco/AppShell";
import { DottedNumber } from "@/components/eco/DottedNumber";
import { RichText } from "@/components/eco/RichText";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { buildAiContext } from "@/lib/eco/aiContext";
import { useHealth } from "@/lib/eco/health/provider";
import { askAssistant } from "@/lib/eco/assistant.functions";
import { useEco } from "@/lib/eco/provider";
import { speak, stopSpeaking } from "@/lib/eco/speech";
import {
  startVoiceCapture,
  transcribeBlob,
  voiceCaptureSupported,
  type VoiceCaptureHandle,
} from "@/lib/eco/voice";

const TITLE = "AI assistant — ask about your Aurollis pattern";
const DESCRIPTION =
  "Ask the Aurollis assistant about your own baseline and recent changes. It interprets your real data and never diagnoses.";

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
  const { checkins, symptoms } = useHealth();
  const { open: openAccountDialog } = useAccountDialog();
  const ask = useServerFn(askAssistant);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hi! I read your Aurollis data — your personal baseline, recent deviations and the detected pattern. Ask me what changed or what to watch. I explain patterns; I don't diagnose.",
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
      const context = buildAiContext({ records, baseline, pattern, demoMode, checkins, symptoms });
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
          speak(result.reply, {
            onStart: () => setSpeaking(true),
            onEnd: () => setSpeaking(false),
            onError: (message) => {
              setSpeaking(false);
              toast.error(message, { id: "tts-error" });
            },
          });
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
    // An explicit tap on "read aloud" plays even if automatic spoken replies are off.
    setSpeaking(true);
    speak(text, {
      force: true,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: (message) => {
        setSpeaking(false);
        toast.error(message, { id: "tts-error" });
      },
    });
  }

  return (
    <AppShell
      title="AI assistant"
      subtitle="Grounded in your own Aurollis data. It interprets your baseline and deviations — it does not invent numbers and does not diagnose."
      meta={
        <div className="text-right">
          <p className="text-xs text-muted-foreground">In context</p>
          <p className="mt-1.5 flex items-baseline justify-end gap-1.5">
            <DottedNumber
              value={String(records.length)}
              size={22}
              label={`${records.length} logged days in context`}
            />
            <span className="text-xs text-muted-foreground">days</span>
          </p>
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
                className={`max-w-[85%] px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "ml-auto rounded-[22px] rounded-br-lg bg-primary text-primary-foreground"
                    : "glass-tile rounded-[22px] rounded-bl-lg text-foreground"
                }`}
              >
                <RichText text={m.content} />
              </li>
            ))}
            {mutation.isPending ? (
              <li className="glass-tile max-w-[85%] rounded-[22px] rounded-bl-lg px-4 py-3 text-sm text-muted-foreground">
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
            <h2 className="font-display text-base font-medium tracking-tight">Try asking</h2>
            <ul className="mt-3 space-y-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    className="glass-tile w-full cursor-pointer rounded-2xl px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="glass-panel p-5">
            <h2 className="font-display text-base font-medium tracking-tight">
              Voice &amp; speech
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Spoken replies use the voice, language and speed you choose. Test a voice or switch
              automatic reading off in Voice &amp; speech settings.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => openAccountDialog("voice")}
            >
              <AudioLines className="size-4" aria-hidden />
              Voice &amp; speech settings
            </Button>
          </div>
          <div className="glass-panel p-5 text-sm text-muted-foreground">
            <h2 className="font-display text-base font-medium tracking-tight text-foreground">
              What it can see
            </h2>
            <p className="mt-2 leading-relaxed">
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
