import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Browser/anon client — safe for RLS-protected reads from client components. */
export function supabaseAnon(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase anon env vars are not set");
  return createClient(url, key);
}

/** Server-only client. Never import this from a client component. */
export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service-role env vars are not set");
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Per-call telemetry, mirroring the `model_logs` table in the Hermes schema. */
export async function logModelCall(entry: {
  model: string;
  intent: string;
  namespace: string;
  tokens: number | null;
  latencyMs: number;
}): Promise<void> {
  try {
    await supabaseAdmin().from("model_logs").insert({
      model: entry.model,
      intent: entry.intent,
      namespace: entry.namespace,
      tokens: entry.tokens,
      latency_ms: entry.latencyMs,
    });
  } catch (err) {
    // Telemetry must never fail a learner's turn.
    console.warn("[supabase] model_logs insert failed:", err);
  }
}
