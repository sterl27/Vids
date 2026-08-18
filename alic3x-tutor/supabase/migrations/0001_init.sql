-- Alic3X Tutor — initial schema.
-- Mirrors the Hermes conventional tables (agent_sessions, model_logs) and adds
-- the tutor's own progress tracking.

create table if not exists agent_sessions (
  id            uuid primary key default gen_random_uuid(),
  session_key   text not null unique,
  surface       text not null default 'tutor-chat',   -- 'tutor-chat' | 'elevenlabs'
  started_at    timestamptz not null default now(),
  ended_at      timestamptz
);

create table if not exists model_logs (
  id          bigserial primary key,
  model       text not null,
  intent      text not null,
  namespace   text not null,
  tokens      integer,
  latency_ms  integer not null,
  created_at  timestamptz not null default now()
);

create index if not exists model_logs_created_at_idx on model_logs (created_at desc);
create index if not exists model_logs_model_idx on model_logs (model);

-- What the learner has actually covered, so the tutor escalates instead of
-- restating. `confidence` is the tutor's read, 0-100, updated per session.
create table if not exists lesson_progress (
  id           bigserial primary key,
  session_key  text not null,
  topic        text not null,               -- 'sidechain', 'lufs', '808-tuning', ...
  confidence   smallint not null default 0 check (confidence between 0 and 100),
  last_seen_at timestamptz not null default now(),
  unique (session_key, topic)
);

create index if not exists lesson_progress_session_idx on lesson_progress (session_key);

-- Service-role writes only; no anon access until auth is wired up.
alter table agent_sessions  enable row level security;
alter table model_logs      enable row level security;
alter table lesson_progress enable row level security;
