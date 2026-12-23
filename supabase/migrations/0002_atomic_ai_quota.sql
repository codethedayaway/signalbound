-- Atomic, UTC-day AI quota increments. Only the trusted Edge Function service role may call this.
create or replace function public.consume_ai_quota(requested_user uuid, max_requests integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
begin
  if requested_user is null or max_requests < 1 then
    raise exception 'invalid quota request';
  end if;

  insert into public.ai_usage(user_id, day, request_count)
  values (requested_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update
    set request_count = public.ai_usage.request_count + 1
    where public.ai_usage.request_count < max_requests
  returning true into allowed;

  return coalesce(allowed, false);
end;
$$;

revoke all on function public.consume_ai_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, integer) to service_role;