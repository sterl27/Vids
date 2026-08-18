import type { Intent, ModelId } from "./types";

/**
 * Hermes routing table. GPT-5.5 is the default orchestrator; every other route
 * is a specialist. This tutor is music-first, so `music` is the common path.
 */
const ROUTES: Record<Intent, ModelId> = {
  music: "google/gemini-3-pro",
  code: "anthropic/claude-opus-4.1",
  perception: "nvidia/nemotron-omni",
  general: "openai/gpt-5.5",
};

/** Local fallback on dell-right when OpenRouter is unreachable. */
export const LOCAL_FALLBACK: ModelId = "qwen/qwen3-30b";

const CODE_HINTS =
  /\b(abletonosc|osc|m4l|max for live|typescript|python|script|api|endpoint|stack trace|regex|bridge|deploy)\b/i;

const PERCEPTION_HINTS =
  /\b(listen to|hear this|this bounce|spectrum|waveform|screenshot|this image|attached audio)\b/i;

// Word-boundary matching means singulars do not cover plurals, so nouns that
// learners naturally pluralise ("the vocals", "my hats") carry an explicit s?,
// and open-ended stems use \w* rather than a fixed ending.
const MUSIC_HINTS =
  /\b(mix|mixing|master|mastering|lufs|eq|compress\w*|sidechain|reverb|delay|808s?|bpm|tempo|swing|groove|shuffle|quantiz\w*|velocit\w*|transients?|keys?|scales?|chords?|drums?|kicks?|snares?|hi-?hats?|hats?|percussion|samples?|stems?|arrangement|sound design|wavetable|phonk|synths?|bass|vocals?|sub|low-?end|headroom|limiter|saturation|distortion|stereo|panning|filters?|lfo|envelopes?|adsr)\b/i;

/**
 * Classify a learner turn. Order matters: perception wins over music because an
 * audio attachment needs a multimodal model even when the question is musical.
 */
export function classifyIntent(text: string): Intent {
  if (PERCEPTION_HINTS.test(text)) return "perception";
  if (CODE_HINTS.test(text)) return "code";
  if (MUSIC_HINTS.test(text)) return "music";
  return "general";
}

export function modelForIntent(intent: Intent): ModelId {
  return ROUTES[intent];
}

/** Namespaces worth searching for a given intent, most relevant first. */
export function namespacesForIntent(intent: Intent) {
  switch (intent) {
    case "music":
      return ["musaix", "ableton", "convo"] as const;
    case "code":
      return ["docs", "ableton", "convo"] as const;
    case "perception":
      return ["musaix", "convo"] as const;
    default:
      return ["convo", "docs"] as const;
  }
}
