-- 0001_initial.sql
-- Core schema for the Loopwise / Signalbound learner app.
--
-- ============================================================
-- READ THIS FIRST
-- ============================================================
-- This file is for a FRESH Supabase project only.
--
-- It was reconstructed from the queries in app.js, admin.html, game-auth.js
-- and supabase/functions/loopwise/index.ts, because the original file in the
-- repo was empty. The live project already has all eight of these tables
-- (plus the seven created by 0002-0007), so running this against it would
-- drop and recreate every policy below.
--
-- If you only want the repo to be complete, commit this file and never run it.
-- If you are rebuilding from scratch, apply 0001 -> 0007 in order.
--
-- Safe to re-run on an empty project: tables use IF NOT EXISTS, policies are
-- dropped before being recreated, and the settings seed uses ON CONFLICT.
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- profiles
--   Read by: admin.html (own row), Edge Function isAdmin() (service role)
-- ============================================================
create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null default 'learner' check (role in ('learner', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "Users read their own profile" on public.profiles;
create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));

-- Helper for admin-only read policies below.
-- SECURITY DEFINER so it can read profiles without recursive RLS evaluation.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- New signups always receive role 'learner'.
-- The role is never read from signup metadata, which the client controls.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, role)
  values (new.id, 'learner')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill users that existed before the trigger was installed.
insert into public.profiles (user_id, role)
select u.id, 'learner' from auth.users u
on conflict (user_id) do nothing;

-- To create the first admin: verify the account UUID in the Supabase dashboard,
-- then run this once as the project owner. Never expose a role editor to signup.
--   update public.profiles set role = 'admin' where user_id = '<uuid>';

-- ============================================================
-- learner_progress
--   app.js: .upsert({...}, { onConflict: 'user_id' })
--           .select('completed_lesson_ids,xp,bookmarked_ids').eq('user_id', id).maybeSingle()
-- ============================================================
create table if not exists public.learner_progress (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  completed_lesson_ids text[] not null default '{}',
  bookmarked_ids       text[] not null default '{}',
  xp                   integer not null default 0 check (xp >= 0),
  updated_at           timestamptz not null default now()
);

alter table public.learner_progress enable row level security;
revoke all on public.learner_progress from anon, authenticated;
grant select, insert, update on public.learner_progress to authenticated;

drop policy if exists "Learners read their own progress" on public.learner_progress;
create policy "Learners read their own progress"
  on public.learner_progress for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Learners insert their own progress" on public.learner_progress;
create policy "Learners insert their own progress"
  on public.learner_progress for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Learners update their own progress" on public.learner_progress;
create policy "Learners update their own progress"
  on public.learner_progress for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ============================================================
-- ai_usage
--   Written only by public.consume_ai_quota() in 0002, called with the
--   service role from the Edge Function. No client access at all.
-- ============================================================
create table if not exists public.ai_usage (
  user_id       uuid not null references auth.users(id) on delete cascade,
  day           date not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant all on public.ai_usage to service_role;

-- ============================================================
-- lesson_feedback
--   Edge Function record-feedback: insert { user_id, lesson_id, rating, comment, report }
--   admin.html: .select('lesson_id,rating,report,comment,created_at').order('created_at')
-- ============================================================
create table if not exists public.lesson_feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  lesson_id  text not null check (char_length(lesson_id) between 1 and 100),
  rating     text not null check (rating in ('helpful', 'not_helpful')),
  comment    text check (comment is null or char_length(comment) <= 2000),
  report     boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists lesson_feedback_lesson_time_idx
  on public.lesson_feedback (lesson_id, created_at desc);

alter table public.lesson_feedback enable row level security;
revoke all on public.lesson_feedback from anon, authenticated;
grant select, insert on public.lesson_feedback to authenticated;

drop policy if exists "Learners insert their own feedback" on public.lesson_feedback;
create policy "Learners insert their own feedback"
  on public.lesson_feedback for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Learners and admins read feedback" on public.lesson_feedback;
create policy "Learners and admins read feedback"
  on public.lesson_feedback for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- ============================================================
-- content_versions
--   Written only by the Edge Function (service role).
--   admin.html reads drafts: .eq('status','draft').order('created_at', desc)
-- ============================================================
create table if not exists public.content_versions (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   text not null check (char_length(lesson_id) between 1 and 200),
  version     integer not null default 1 check (version >= 1),
  status      text not null default 'draft'
              check (status in ('draft', 'published', 'rejected', 'reverted')),
  content     jsonb not null default '{}'::jsonb,
  reason      text,
  evidence    jsonb not null default '{}'::jsonb,
  created_by  uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (lesson_id, version)
);

create index if not exists content_versions_status_idx
  on public.content_versions (status, created_at desc);
create index if not exists content_versions_lesson_idx
  on public.content_versions (lesson_id, version desc);

alter table public.content_versions enable row level security;
revoke all on public.content_versions from anon, authenticated;
grant select on public.content_versions to authenticated;

drop policy if exists "Admins read content versions" on public.content_versions;
create policy "Admins read content versions"
  on public.content_versions for select to authenticated
  using (public.is_admin());

-- ============================================================
-- improvement_jobs
--   admin.html: .select('id,job_type,status,result_version_id,error_code,created_at')
-- ============================================================
create table if not exists public.improvement_jobs (
  id                uuid primary key default gen_random_uuid(),
  job_type          text not null check (job_type in ('analyze')),
  status            text not null default 'queued'
                    check (status in ('queued', 'processing', 'complete', 'failed')),
  requested_by      uuid references auth.users(id) on delete set null,
  payload           jsonb not null default '{}'::jsonb,
  result_version_id uuid references public.content_versions(id) on delete set null,
  error_code        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists improvement_jobs_created_idx
  on public.improvement_jobs (created_at desc);

alter table public.improvement_jobs enable row level security;
revoke all on public.improvement_jobs from anon, authenticated;
grant select on public.improvement_jobs to authenticated;

drop policy if exists "Admins read improvement jobs" on public.improvement_jobs;
create policy "Admins read improvement jobs"
  on public.improvement_jobs for select to authenticated
  using (public.is_admin());

-- ============================================================
-- audit_log
--   Written only by the Edge Function (service role).
-- ============================================================
create table if not exists public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references auth.users(id) on delete set null,
  action     text not null,
  object_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx
  on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

drop policy if exists "Admins read the audit log" on public.audit_log;
create policy "Admins read the audit log"
  on public.audit_log for select to authenticated
  using (public.is_admin());

-- ============================================================
-- app_settings
--   Edge Function publish-content reads key='publishing' and requires
--   value->>'paused' = 'false' before approving. Seeded paused.
-- ============================================================
create table if not exists public.app_settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values ('publishing', '{"paused": true}'::jsonb)
on conflict (key) do nothing;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to authenticated;

drop policy if exists "Admins read app settings" on public.app_settings;
create policy "Admins read app settings"
  on public.app_settings for select to authenticated
  using (public.is_admin());

-- ============================================================
-- Service-role grants
-- The service role bypasses RLS but still needs table privileges.
-- ============================================================
grant all on table
  public.profiles,
  public.learner_progress,
  public.ai_usage,
  public.lesson_feedback,
  public.content_versions,
  public.improvement_jobs,
  public.audit_log,
  public.app_settings
to service_role;
