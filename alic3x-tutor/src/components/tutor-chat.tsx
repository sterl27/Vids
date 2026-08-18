"use client";

import { useCallback, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { MessageList } from "./message-list";
import { StatusBar } from "./status-bar";
import { VoiceToggle } from "./voice-toggle";
import type { Message, ModelId } from "@/lib/types";

function uid() {
  return crypto.randomUUID();
}

export function TutorChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [intent, setIntent] = useState<string | null>(null);
  const sessionId = useRef(uid());

  const appendTranscript = useCallback(
    (role: "user" | "assistant", content: string) => {
      setMessages((prev) => [
        ...prev,
        { id: uid(), role, content, createdAt: new Date().toISOString() },
      ]);
    },
    [],
  );

  async function send() {
    const text = input.trim();
    if (!text || streaming) return;

    const userTurn: Message = {
      id: uid(),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    const history = [...messages, userTurn];

    setMessages(history);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionId.current,
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`chat failed: ${res.status}`);
      }

      setIntent(res.headers.get("x-tutor-intent"));
      const model = (res.headers.get("x-tutor-model") ?? undefined) as ModelId | undefined;

      const replyId = uid();
      setMessages((prev) => [
        ...prev,
        { id: replyId, role: "assistant", content: "", model, createdAt: new Date().toISOString() },
      ]);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) => (m.id === replyId ? { ...m, content: m.content + chunk } : m)),
        );
      }
    } catch (err) {
      console.error(err);
      appendTranscript(
        "assistant",
        "Route failed. Check OPENROUTER_API_KEY, then try again.",
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="mx-auto flex h-screen max-w-5xl flex-col">
      <StatusBar intent={intent} />

      <MessageList messages={messages} streaming={streaming} />

      <div className="border-t border-edge px-6 py-5">
        <div className="flex items-end gap-3">
          <VoiceToggle onTranscript={appendTranscript} />

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder="Kick and 808 are fighting below 80Hz — what do I do?"
            className="max-h-40 min-h-10 flex-1 resize-none rounded-md border border-edge bg-panel px-3 py-2.5 text-[15px] text-ink outline-none placeholder:text-muted/70 focus:border-cyan/50"
          />

          <button
            type="button"
            onClick={() => void send()}
            disabled={streaming || input.trim().length === 0}
            className="flex size-10 items-center justify-center rounded-md border border-cyan/40 bg-cyan/10 text-cyan transition hover:bg-cyan/20 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <SendHorizontal className="size-4" />
          </button>
        </div>

        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted/60">
          enter to send · shift+enter for newline
        </p>
      </div>
    </div>
  );
}
