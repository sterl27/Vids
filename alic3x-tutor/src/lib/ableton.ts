/**
 * ColdCase Studio OS bridge client (abletonBridge.ts v3.0).
 *
 * The tutor uses this for hands-on lessons — "set the tempo to 85 and loop bars
 * 9-16 so you can hear the swing" — by driving Live directly. The bridge is only
 * reachable when the tutor runs on the studio machine or over the homelab LAN,
 * so every call is best-effort and reports its own reachability.
 */

const BRIDGE_URL = process.env.COLDCASE_BRIDGE_URL ?? "http://127.0.0.1:8765";

export interface BridgeResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function call<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 3000,
): Promise<BridgeResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BRIDGE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "content-type": "application/json", ...init?.headers },
    });
    if (!res.ok) return { ok: false, error: `bridge ${res.status}` };
    return { ok: true, data: (await res.json()) as T };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "bridge unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Is Live up and listening? Drives the console's bridge status pill. */
export async function bridgeStatus(): Promise<BridgeResult<{ live: boolean }>> {
  return call<{ live: boolean }>("/status");
}

export async function setTempo(bpm: number): Promise<BridgeResult> {
  if (bpm < 20 || bpm > 999) return { ok: false, error: "bpm out of range" };
  return call("/transport/tempo", {
    method: "POST",
    body: JSON.stringify({ bpm }),
  });
}

export async function fireClip(
  trackIndex: number,
  clipIndex: number,
): Promise<BridgeResult> {
  return call("/clip/fire", {
    method: "POST",
    body: JSON.stringify({ track: trackIndex, clip: clipIndex }),
  });
}

export async function setLoop(
  startBar: number,
  lengthBars: number,
): Promise<BridgeResult> {
  return call("/transport/loop", {
    method: "POST",
    body: JSON.stringify({ start: startBar, length: lengthBars }),
  });
}
