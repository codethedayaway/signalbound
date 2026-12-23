-- Opt-in, privacy-conscious lesson learning signals. Raw answers, code, tutor chats,
-- comments, names, and email addresses are intentionally not stored here.
create table if not exists public.learning_events (
  event_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (char_length(lesson_id) between 1 and 100),
  event_type text not null check (event_type in ('lesson_open','lesson_exit','lesson_complete','hint_used','practice_check','quiz_attempt','lesson_revisit','next_step','clarity_rating','confidence_rating','section_milestone')),
  metadata jsonb not null default '{}'::jsonb check (octet_length(metadata::text) <= 1200),
  occurred_at timestamptz not null default now()
);
create index if not exists learning_events_lesson_time_idx on public.learning_events(lesson_id, occurred_at desc);
create index if not exists learning_events_user_time_idx on public.learning_events(user_id, occurred_at desc);
alter table public.learning_events enable row level security;
revoke all on public.learning_events from anon, authenticated;
-- Only the trusted Edge Function service role can write or read these signals.
grant all on public.learning_events to service_role;
