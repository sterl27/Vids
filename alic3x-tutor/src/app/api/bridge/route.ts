import { NextResponse } from "next/server";
import { z } from "zod";
import { bridgeStatus, setTempo, setLoop, fireClip } from "@/lib/ableton";

export const runtime = "nodejs";

/** Console status pill — is Live reachable from wherever the tutor is running? */
export async function GET() {
  const status = await bridgeStatus();
  return NextResponse.json({ reachable: status.ok, ...status.data });
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("tempo"), bpm: z.number().min(20).max(999) }),
  z.object({
    action: z.literal("loop"),
    startBar: z.number().int().min(1),
    lengthBars: z.number().int().min(1).max(256),
  }),
  z.object({
    action: z.literal("fire"),
    track: z.number().int().min(0),
    clip: z.number().int().min(0),
  }),
]);

export async function POST(req: Request) {
  const parsed = ActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bridge action", detail: parsed.error.issues },
      { status: 400 },
    );
  }

  const body = parsed.data;
  const result =
    body.action === "tempo"
      ? await setTempo(body.bpm)
      : body.action === "loop"
        ? await setLoop(body.startBar, body.lengthBars)
        : await fireClip(body.track, body.clip);

  // A missing bridge is an expected condition, not a server error — the tutor
  // falls back to teaching the click-path in Live.
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
