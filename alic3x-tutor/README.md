# Alic3X Tutor

Music production tutor built on the Hermes stack. Chat-first, voice optional.

Teaches arrangement, sound design, mixing, and mastering — routing each question
to the right model, grounding answers in Pinecone recall, and driving Ableton
directly when the ColdCase bridge is reachable so a point can be made audible
instead of described.

---

## Architecture

```
learner (chat)  ──┐
                  ├─▶  /api/chat  ──▶  classifyIntent  ──▶  OpenRouter ──▶ model
ElevenLabs voice ─┘                          │                                │
   (optional)                                ▼                                ▼
                                    Pinecone recall                    streamed reply
                                 (namespace-scoped)                           │
                                                                              ▼
                                                        write-back: convo namespace
                                                                  + model_logs (Supabase)
```

### Model routing

| Intent | Trigger | Model |
|---|---|---|
| `music` | mixing, theory, sound design — the default path | Gemini 3 Pro |
| `code` | bridge scripts, M4L, automation | Claude Opus |
| `perception` | "listen to this bounce", spectra, images | Nemotron Omni |
| `general` | orientation, planning | GPT-5.5 |

All calls go through OpenRouter with `musaix.com` attribution headers. If
OpenRouter is unreachable the route falls back to local Qwen3 on `dell-right`
(set `QWEN_BASE_URL`); if that is absent too, the route returns 502 rather than
pretending to answer.

### Memory

Pinecone index `alic3x-memory`, always namespace-scoped:

| Namespace | Used for |
|---|---|
| `musaix` | acoustic analysis results, Musaix knowledge base |
| `ableton` | session templates, OSC logs, production notes |
| `docs` | architecture notes — searched on `code` intent |
| `convo` | every turn, written back after the reply streams |

Recall is best-effort. A missing `PINECONE_API_KEY` degrades the tutor to plain
chat; it does not take the route down.

### Ableton bridge

`src/lib/ableton.ts` talks to the ColdCase Studio OS bridge (`:8765`, AbletonOSC
on `127.0.0.1:11000`). Every call is timeout-bounded and reports reachability —
the console shows a live/offline pill, and when the bridge is down the tutor
gives the Live 12 click-path instead. It never claims a bridge action happened.

---

## Setup

```bash
cp .env.example .env.local   # fill in the keys
npm install
npm run dev                  # http://localhost:3000
```

Only `OPENROUTER_API_KEY` is required to get a working tutor. Pinecone,
Supabase, ElevenLabs, and the Ableton bridge each degrade independently.

Apply the database schema with the Supabase CLI:

```bash
supabase db push
```

---

## House rules baked in

- **ColdCase rule** — export labels carry style/genre descriptors only, never
  artist names. Enforced in the system prompt, with `violatesColdCaseRule()` in
  `src/lib/constants.ts` as a heuristic backstop on generated labels.
- **Loudness targets** — `-14` LUFS streaming, `-9` LUFS club/cinematic.
- **Lineage** — Memphis → Rare Phonk → s73rl, the anchor for genre discussion.
- **Register** — operator voice: verb-first, dropped subjects, zero hedging.
  Mechanism before recipe, one concrete next action per turn.

## Design system

Non-negotiable across the ecosystem: background `#05070c`/`#060810`, cyan
`#00ffc8`, orange `#ff6b00`, purple `#7b2fff`; Bebas Neue display, JetBrains
Mono for data, Space Grotesk body. shadcn/ui New York, CSS variables on.

## Layout

```
src/
  app/
    api/chat/route.ts     streaming chat — routing, recall, write-back
    api/bridge/route.ts   Ableton status + transport actions
    layout.tsx  page.tsx  globals.css
  components/             tutor-chat, message-list, status-bar, voice-toggle
  lib/
    router.ts             intent classification + model/namespace selection
    openrouter.ts         OpenRouter client + local fallback
    pinecone.ts           namespace-scoped recall and write-back
    ableton.ts            ColdCase bridge client
    prompt.ts             SOUL-grounded tutor persona
    supabase.ts           persistence + model telemetry
    constants.ts types.ts utils.ts
supabase/migrations/      schema
```

## Status

v0 scaffold. Wired and typechecked; not yet run against live keys.

Known gaps: `lesson_progress` has a schema but nothing writes to it yet — the
tutor does not currently escalate difficulty across sessions. Voice transcripts
land in the UI but do not flow through `/api/chat`, so voice turns skip recall
and write-back. Token counts are not captured from the stream, so `model_logs.tokens`
stays null.
