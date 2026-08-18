import { Pinecone } from "@pinecone-database/pinecone";
import { openrouter } from "./openrouter";
import type { Namespace, RetrievedChunk } from "./types";

let pc: Pinecone | null = null;

function client(): Pinecone {
  if (pc) return pc;
  const apiKey = process.env.PINECONE_API_KEY;
  if (!apiKey) throw new Error("PINECONE_API_KEY is not set — see .env.example");
  pc = new Pinecone({ apiKey });
  return pc;
}

function index() {
  return client().index(process.env.PINECONE_INDEX ?? "alic3x-memory");
}

/**
 * Embeds text for query and upsert. If `alic3x-memory` is ever migrated to
 * Pinecone integrated inference, drop this and use `index.searchRecords`
 * instead — the namespace layout stays the same either way.
 */
async function embed(text: string): Promise<number[]> {
  const res = await openrouter().embeddings.create({
    model: "google/text-embedding-004",
    input: text,
  });
  return res.data[0].embedding;
}

/** Namespace-scoped retrieval. Always scoped — never query the index bare. */
export async function recall(
  namespaces: readonly Namespace[],
  query: string,
  topK = 5,
): Promise<RetrievedChunk[]> {
  const vector = await embed(query);

  const perNamespace = await Promise.all(
    namespaces.map(async (namespace) => {
      const res = await index()
        .namespace(namespace)
        .query({ vector, topK, includeMetadata: true });

      return res.matches.map<RetrievedChunk>((m) => ({
        id: m.id,
        namespace,
        text: String(m.metadata?.text ?? ""),
        score: m.score ?? 0,
        source: m.metadata?.source ? String(m.metadata.source) : undefined,
      }));
    }),
  );

  return perNamespace
    .flat()
    .filter((chunk) => chunk.text.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Write-back after every turn. The Hermes convention is that conversation
 * memory lands in `convo` with a timestamp so it can be replayed in order.
 */
export async function remember(
  namespace: Namespace,
  id: string,
  text: string,
  metadata: Record<string, string | number | boolean> = {},
): Promise<void> {
  const values = await embed(text);
  await index()
    .namespace(namespace)
    .upsert([
      { id, values, metadata: { ...metadata, text, ts: new Date().toISOString() } },
    ]);
}

/**
 * Retrieval is a nice-to-have, not a hard dependency — a missing Pinecone key
 * should degrade the tutor to a plain chat, not take the route down.
 */
export async function recallSafe(
  namespaces: readonly Namespace[],
  query: string,
  topK = 5,
): Promise<RetrievedChunk[]> {
  try {
    return await recall(namespaces, query, topK);
  } catch (err) {
    console.warn("[memory] recall failed, continuing without context:", err);
    return [];
  }
}
