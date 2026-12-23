-- User-owned coding projects with private collaboration and capability-token read-only sharing.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  language text not null check (language in ('HTML', 'JavaScript', 'Python', 'GDScript')),
  code text not null default '' check (char_length(code) <= 100000),
  share_enabled boolean not null default false,
  share_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_share_state_check check ((share_enabled and share_token is not null) or (not share_enabled and share_token is null))
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists projects_owner_updated_idx on public.projects(owner_id, updated_at desc);
create index if not exists project_members_user_idx on public.project_members(user_id, project_id);

alter table public.projects enable row level security;
alter table public.project_members enable row level security;

revoke all on public.projects from anon, authenticated;
grant select, insert, delete on public.projects to authenticated;
revoke all on public.project_members from anon, authenticated;
grant select on public.project_members to authenticated;

create policy "Project owners and collaborators can read projects"
  on public.projects for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.project_members m
      where m.project_id = projects.id and m.user_id = (select auth.uid())
    )
  );

create policy "Users create their own projects"
  on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Only owners delete projects"
  on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Users can read their own project memberships"
  on public.project_members for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.save_project(
  p_project_id uuid,
  p_title text,
  p_language text,
  p_code text,
  p_expected_updated_at timestamptz
) returns jsonb
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_updated_at timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in to save projects.'; end if;
  if p_title is null or char_length(trim(p_title)) not between 1 and 100 then raise exception 'Project titles must be 1 to 100 characters.'; end if;
  if p_language not in ('HTML', 'JavaScript', 'Python', 'GDScript') then raise exception 'Choose a supported project language.'; end if;
  if p_code is null or char_length(p_code) > 100000 then raise exception 'Project code must be 100,000 characters or fewer.'; end if;
  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and (
      p.owner_id = auth.uid() or exists (
        select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid() and m.role = 'editor'
      )
    )
  ) then raise exception 'You do not have edit access to this project.'; end if;

  update public.projects
    set title = trim(p_title), language = p_language, code = p_code, updated_at = clock_timestamp()
    where id = p_project_id and updated_at = p_expected_updated_at
    returning updated_at into v_updated_at;
  if v_updated_at is null then return jsonb_build_object('saved', false); end if;
  return jsonb_build_object('saved', true, 'updated_at', v_updated_at);
end;
$$;

create or replace function public.set_project_sharing(p_project_id uuid, p_enabled boolean, p_token text)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to manage sharing.'; end if;
  if p_enabled and (p_token is null or char_length(p_token) < 32) then raise exception 'A secure share token is required.'; end if;
  update public.projects
    set share_enabled = p_enabled, share_token = case when p_enabled then p_token else null end
    where id = p_project_id and owner_id = auth.uid();
  if not found then raise exception 'Only the project owner can manage sharing.'; end if;
  return true;
end;
$$;

create or replace function public.get_shared_project(p_share_token text)
returns table(id uuid, title text, language text, code text, updated_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select p.id, p.title, p.language, p.code, p.updated_at
  from public.projects p
  where p.share_enabled = true and p.share_token = p_share_token
  limit 1;
$$;

create or replace function public.invite_project_collaborator(p_project_id uuid, p_email text, p_role text)
returns uuid
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to manage collaborators.'; end if;
  if p_role not in ('viewer', 'editor') then raise exception 'Choose viewer or editor access.'; end if;
  if not exists (select 1 from public.projects where id = p_project_id and owner_id = auth.uid()) then raise exception 'Only the project owner can invite collaborators.'; end if;
  select u.id into v_user_id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_user_id is null then raise exception 'No account was found for that email. Ask them to create an account first.'; end if;
  if v_user_id = auth.uid() then raise exception 'You already own this project.'; end if;
  insert into public.project_members(project_id, user_id, role)
    values (p_project_id, v_user_id, p_role)
    on conflict (project_id, user_id) do update set role = excluded.role;
  return v_user_id;
end;
$$;

create or replace function public.get_project_collaborators(p_project_id uuid)
returns table(user_id uuid, email text, role text)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.projects where id = p_project_id and owner_id = auth.uid()) then
    raise exception 'Only the project owner can view its collaborators.';
  end if;
  return query
    select m.user_id, u.email::text, m.role
    from public.project_members m join auth.users u on u.id = m.user_id
    where m.project_id = p_project_id order by lower(u.email);
end;
$$;

create or replace function public.remove_project_collaborator(p_project_id uuid, p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.projects where id = p_project_id and owner_id = auth.uid()) then
    raise exception 'Only the project owner can remove collaborators.';
  end if;
  delete from public.project_members where project_id = p_project_id and user_id = p_user_id;
  return true;
end;
$$;

revoke all on function public.save_project(uuid, text, text, text, timestamptz) from public, anon;
revoke all on function public.set_project_sharing(uuid, boolean, text) from public, anon;
revoke all on function public.get_shared_project(text) from public;
revoke all on function public.invite_project_collaborator(uuid, text, text) from public, anon;
revoke all on function public.get_project_collaborators(uuid) from public, anon;
revoke all on function public.remove_project_collaborator(uuid, uuid) from public, anon;
grant execute on function public.save_project(uuid, text, text, text, timestamptz) to authenticated;
grant execute on function public.set_project_sharing(uuid, boolean, text) to authenticated;
grant execute on function public.get_shared_project(text) to anon, authenticated;
grant execute on function public.invite_project_collaborator(uuid, text, text) to authenticated;
grant execute on function public.get_project_collaborators(uuid) to authenticated;
grant execute on function public.remove_project_collaborator(uuid, uuid) to authenticated;
