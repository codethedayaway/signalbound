-- Private per-user Signalbound saves, synchronized across signed-in devices.
create table if not exists public.signalbound_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb check (jsonb_typeof(state) = 'object'),
  updated_at timestamptz not null default now(),
  constraint signalbound_progress_state_size check (pg_column_size(state) <= 262144)
);

alter table public.signalbound_progress enable row level security;
revoke all on public.signalbound_progress from anon, authenticated;
grant select, insert, update, delete on public.signalbound_progress to authenticated;

create policy "Users read their own Signalbound save"
  on public.signalbound_progress for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create their own Signalbound save"
  on public.signalbound_progress for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users update their own Signalbound save"
  on public.signalbound_progress for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users delete their own Signalbound save"
  on public.signalbound_progress for delete to authenticated
  using (user_id = (select auth.uid()));
