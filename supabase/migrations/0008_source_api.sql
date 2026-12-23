-- Curated source files served by the source-api Edge Function.
-- Only the service role can access this table directly; the function enforces
-- public read and admin-only import rules.
create table if not exists public.project_source_files (
  path text primary key check (char_length(path) between 1 and 240),
  content text not null check (char_length(content) <= 200000),
  updated_at timestamptz not null default now()
);

alter table public.project_source_files enable row level security;
revoke all on public.project_source_files from anon, authenticated;
grant select, insert, update, delete on public.project_source_files to service_role;
