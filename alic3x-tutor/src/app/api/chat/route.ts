import { NextResponse } from "next/server";
import { z } from "zod";
import { openrouter, localFallback } from "@/lib/openrouter";
import { classifyIntent, modelForIntent, namespacesForIntent, LOCAL_FALLBACK } from "@/lib/router";
import { recallSafe, remember } from "@/lib/pinecone";
import { logModelCall } from "@/lib/supabase";
import { TUTOR_SYSTEM, renderContext } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 60;

const RequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8000),
      }),
    )
    .min(1)
    .max(50),
  sessionId: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", detail: parsed.error.issues },
      { status: 400 },
    );
  }

  const { messages, sessionId } = parsed.data;
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return NextResponse.json({ error: "No user turn to answer" }, { status: 400 });
  }

  const intent = classifyIntent(lastUser.content);
  const model = modelForIntent(intent);
  const namespaces = namespacesForIntent(intent);
  const chunks = await recallSafe(namespaces, lastUser.content);
  const context = renderContext(chunks);

  const startedAt = Date.now();
  let client = openrouter();
  let activeModel: string = model;

  let stream;
  try {
    stream = await client.chat.completions.create({
      model,
      stream: true,
      messages: [
        { role: "system", content: TUTOR_SYSTEM },
        ...(context ? [{ role: "system" as const, content: context }] : []),
        ...messages,
      ],
    });
  } catch (err) {
    // OpenRouter down — try local Qwen3 on dell-right before giving up.
    const local = localFallback();
    if (!local) {
      console.error("[chat] OpenRouter failed and no local fallback:", err);
      return NextResponse.json({ error: "All model routes unavailable" }, { status: 502 });
    }
    client = local;
    activeModel = LOCAL_FALLBACK;
    stream = await client.chat.completions.create({
      model: LOCAL_FALLBACK,
      stream: true,
      messages: [
        { role: "system", content: TUTOR_SYSTEM },
        ...(context ? [{ role: "system" as const, content: context }] : []),
        ...messages,
      ],
    });
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        for await (const part of stream) {
          const delta = part.choices[0]?.delta?.content;
          if (!delta) continue;
          full += delta;
          controller.enqueue(encoder.encode(delta));
        }
      } catch (err) {
        console.error("[chat] stream aborted:", err);
      } finally {
        controller.close();
      }

      // Write-back and telemetry happen after the learner already has the answer.
      const turn = `Q: ${lastUser.content}\nA: ${full}`;
      await Promise.allSettled([
        remember("convo", `${sessionId}:${Date.now()}`, turn, {
          session: sessionId,
          intent,
          model: activeModel,
        }),
        logModelCall({
          model: activeModel,
          intent,
          namespace: namespaces.join(","),
          tokens: null,
          latencyMs: Date.now() - startedAt,
        }),
      ]);
    },
  });

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-tutor-model": activeModel,
      "x-tutor-intent": intent,
      "x-tutor-citations": String(chunks.length),
    },
  });
}
