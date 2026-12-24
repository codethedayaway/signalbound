create table if not exists public.learner_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  locale text not null default 'en' check (char_length(locale) <= 10),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  text_size text not null default 'normal' check (text_size in ('normal', 'large')),
  high_contrast boolean not null default false,
  analytics_consent boolean not null default false,
  personalization_consent boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.learner_preferences enable row level security;
revoke all on public.learner_preferences from anon, authenticated;
grant select, insert, update on public.learner_preferences to authenticated;

drop policy if exists "Learners manage their preferences" on public.learner_preferences;
create policy "Learners manage their preferences"
  on public.learner_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.learner_sync_versions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  base_revision bigint not null default 0,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.learner_sync_versions enable row level security;
revoke all on public.learner_sync_versions from anon, authenticated;
grant select, insert, update on public.learner_sync_versions to authenticated;

drop policy if exists "Learners manage their sync state" on public.learner_sync_versions;
create policy "Learners manage their sync state"
  on public.learner_sync_versions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.spaced_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (char_length(lesson_id) between 1 and 100),
  interval_days integer not null default 1 check (interval_days between 1 and 365),
  repetitions integer not null default 0 check (repetitions >= 0),
  ease numeric(4,2) not null default 2.50 check (ease between 1.30 and 3.50),
  due_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.spaced_reviews enable row level security;
revoke all on public.spaced_reviews from anon, authenticated;
grant select, insert, update, delete on public.spaced_reviews to authenticated;

drop policy if exists "Learners manage their reviews" on public.spaced_reviews;
create policy "Learners manage their reviews"
  on public.spaced_reviews for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
