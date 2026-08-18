export type Role = "user" | "assistant" | "system";

export interface Message {
  id: string;
  role: Role;
  content: string;
  /** Model that produced an assistant turn. Absent on user turns. */
  model?: ModelId;
  createdAt: string;
}

/** Pinecone namespaces on the `alic3x-memory` index. */
export type Namespace = "convo" | "lyrics" | "docs" | "ableton" | "musaix";

/** OpenRouter model slugs, one per route in the Hermes routing table. */
export type ModelId =
  | "openai/gpt-5.5"
  | "anthropic/claude-opus-4.1"
  | "google/gemini-3-pro"
  | "nvidia/nemotron-omni"
  | "qwen/qwen3-30b";

/** What kind of help the learner is asking for. Drives model selection. */
export type Intent =
  | "music" // theory, arrangement, mixing, sound design — the default here
  | "code" // bridge scripts, M4L devices, automation
  | "perception" // "listen to this bounce", "look at this spectrum"
  | "general"; // orientation, planning, small talk

export interface RetrievedChunk {
  id: string;
  namespace: Namespace;
  text: string;
  score: number;
  source?: string;
}

export interface TutorTurn {
  reply: string;
  model: ModelId;
  intent: Intent;
  citations: RetrievedChunk[];
}
