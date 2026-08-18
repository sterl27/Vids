"use client";

import { useConversation } from "@elevenlabs/react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

const AGENT_ID = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID;

/**
 * Voice is the optional layer — chat is the primary loop. When the agent ID is
 * absent the button renders disabled rather than disappearing, so it is obvious
 * that voice exists and is simply not configured.
 */
export function VoiceToggle({
  onTranscript,
}: {
  onTranscript: (role: "user" | "assistant", text: string) => void;
}) {
  const conversation = useConversation({
    onMessage: (message: { source: string; message: string }) => {
      onTranscript(message.source === "user" ? "user" : "assistant", message.message);
    },
    onError: (error: unknown) => console.error("[voice] elevenlabs error:", error),
  });

  const active = conversation.status === "connected";

  async function toggle() {
    if (!AGENT_ID) return;
    if (active) {
      await conversation.endSession();
      return;
    }
    // Mic permission must be granted before the WebRTC session opens.
    await navigator.mediaDevices.getUserMedia({ audio: true });
    await conversation.startSession({ agentId: AGENT_ID, connectionType: "webrtc" });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!AGENT_ID}
      title={
        AGENT_ID
          ? active
            ? "End voice session"
            : "Start voice session"
          : "Set NEXT_PUBLIC_ELEVENLABS_AGENT_ID to enable voice"
      }
      className={cn(
        "flex size-10 items-center justify-center rounded-md border transition",
        active
          ? "border-orange bg-orange/15 text-orange"
          : "border-edge text-muted hover:border-cyan/40 hover:text-cyan",
        !AGENT_ID && "cursor-not-allowed opacity-40 hover:border-edge hover:text-muted",
      )}
    >
      {active ? <Mic className="size-4" /> : <MicOff className="size-4" />}
    </button>
  );
}
