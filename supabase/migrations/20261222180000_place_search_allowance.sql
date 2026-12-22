-- Monthly count of paid place calls per user and kind. Only the server writes to it.
create table if not exists public.place_search_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  kind text not null,
  used integer not null default 0,
  primary key (user_id, month, kind)
);

alter table public.place_search_usage enable row level security;

drop policy if exists place_search_usage_select_own on public.place_search_usage;
create policy place_search_usage_select_own on public.place_search_usage
  for select to authenticated
  using (user_id = auth.uid());

-- Atomically spends one call of a kind. Returns false when the month's limit is already reached.
create or replace function public.consume_place_search(p_user_id uuid, p_limit integer, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  spent integer;
begin
  if p_limit < 1 then
    return false;
  end if;
  insert into public.place_search_usage as usage (user_id, month, kind, used)
  values (p_user_id, date_trunc('month', now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, month, kind) do update set used = usage.used + 1 where usage.used < p_limit
  returning used into spent;
  return spent is not null;
end;
$$;

revoke all on function public.consume_place_search(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.consume_place_search(uuid, integer, text) to service_role;
