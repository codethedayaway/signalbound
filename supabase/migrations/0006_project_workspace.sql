-- Project save snapshots and account-scoped project progress for the dedicated workspace.
create table if not exists public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  language text not null check (language in ('HTML', 'JavaScript', 'Python', 'GDScript')),
  code text not null,
  saved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_versions_history_idx on public.project_versions(project_id, created_at desc);
alter table public.project_versions enable row level security;
revoke all on public.project_versions from anon, authenticated;
grant select on public.project_versions to authenticated;
create policy "Project collaborators can read version history" on public.project_versions
  for select to authenticated using (
    exists (select 1 from public.projects p where p.id = project_id and (
      p.owner_id = (select auth.uid()) or exists (
        select 1 from public.project_members m where m.project_id = p.id and m.user_id = (select auth.uid())
      )
    ))
  );

create or replace function public.capture_project_version()
returns trigger language plpgsql security definer set search_path = public, auth
as $$
begin
  if old.title is distinct from new.title or old.language is distinct from new.language or old.code is distinct from new.code then
    insert into public.project_versions(project_id, title, language, code, saved_by, created_at)
    values (old.id, old.title, old.language, old.code, auth.uid(), clock_timestamp());
  end if;
  return new;
end;
$$;
drop trigger if exists projects_capture_version on public.projects;
create trigger projects_capture_version before update on public.projects
for each row execute function public.capture_project_version();

-- Seed an initial restorable snapshot for projects that existed before this migration.
insert into public.project_versions(project_id, title, language, code, saved_by, created_at)
select p.id, p.title, p.language, p.code, p.owner_id, p.updated_at
from public.projects p
where not exists (select 1 from public.project_versions v where v.project_id = p.id);

create table if not exists public.project_progress (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  milestones jsonb not null default '[]'::jsonb check (jsonb_typeof(milestones) = 'array'),
  reflection text not null default '' check (char_length(reflection) <= 1200),
  updated_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
alter table public.project_progress enable row level security;
revoke all on public.project_progress from anon, authenticated;
grant select, insert, update on public.project_progress to authenticated;
create policy "Learners manage their own project progress" on public.project_progress
  for all to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.projects p where p.id = project_id and (
      p.owner_id = (select auth.uid()) or exists (
        select 1 from public.project_members m where m.project_id = p.id and m.user_id = (select auth.uid())
      )
    )
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.projects p where p.id = project_id and (
      p.owner_id = (select auth.uid()) or exists (
        select 1 from public.project_members m where m.project_id = p.id and m.user_id = (select auth.uid())
      )
    )
  ));
