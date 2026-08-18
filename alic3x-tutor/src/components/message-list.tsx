"use client";

import { useEffect, useRef } from "react";
import type { Message } from "@/lib/types";
import { cn } from "@/lib/utils";

const MODEL_LABEL: Record<string, string> = {
  "google/gemini-3-pro": "gemini 3 pro",
  "anthropic/claude-opus-4.1": "claude opus",
  "openai/gpt-5.5": "gpt-5.5",
  "nvidia/nemotron-omni": "nemotron omni",
  "qwen/qwen3-30b": "qwen3 · local",
};

export function MessageList({
  messages,
  streaming,
}: {
  messages: Message[];
  streaming: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-6">
        <div className="max-w-md text-center">
          <p className="font-display text-4xl tracking-wide text-cyan">
            What are we working on?
          </p>
          <p className="mt-3 text-sm text-muted">
            Name the problem in the track — the mix, the groove, the sound. Or
            paste a bar count and ask what is wrong with the arrangement.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-6 py-8">
      {messages.map((m) => (
        <div
          key={m.id}
          className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
        >
          <div
            className={cn(
              "max-w-[46rem] rounded-lg border px-4 py-3 text-[15px] leading-relaxed",
              m.role === "user"
                ? "border-edge bg-panel text-ink"
                : "border-cyan/20 bg-cyan/5 text-ink",
            )}
          >
            {m.role === "assistant" && m.model && (
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan/70">
                {MODEL_LABEL[m.model] ?? m.model}
              </div>
            )}
            <p className="whitespace-pre-wrap">{m.content}</p>
          </div>
        </div>
      ))}

      {streaming && (
        <div className="flex justify-start">
          <div className="rounded-lg border border-cyan/20 bg-cyan/5 px-4 py-3">
            <span className="font-mono text-xs text-cyan">thinking…</span>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
