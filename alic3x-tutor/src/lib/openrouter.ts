import OpenAI from "openai";

let client: OpenAI | null = null;

/**
 * OpenRouter is OpenAI-wire-compatible, so the official SDK works as-is. The
 * attribution headers are the OpenClaw gateway convention — they identify the
 * calling surface on the OpenRouter dashboard.
 */
export function openrouter(): OpenAI {
  if (client) return client;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set — see .env.example");
  }

  client = new OpenAI({
    apiKey,
    baseURL: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "https://musaix.com",
      "X-Title": process.env.OPENROUTER_SITE_NAME ?? "musaix.com",
    },
  });

  return client;
}

/**
 * Local Qwen3 on dell-right. Same wire format, no key. Used only when
 * OpenRouter fails outright — never as a routine route.
 */
export function localFallback(): OpenAI | null {
  const baseURL = process.env.QWEN_BASE_URL;
  if (!baseURL) return null;
  return new OpenAI({ apiKey: "local", baseURL });
}
