-- How far people get, so Via-MX can see what is not working. Holds no questions, places or locations.
-- Kept for 12 months, removed with the account, and deleted at once when someone turns it off.

create table public.usage_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  event text not null,
  platform text not null,
  app_version text not null,
  times integer not null default 1,
  primary key (user_id, day, event, platform)
);
create index usage_days_day on public.usage_days (day);

create table public.ai_setup_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  platform text not null,
  app_version text not null,
  first_setup boolean not null,
  guided boolean not null default false,
  furthest smallint not null default 0,
  had_error boolean not null default false,
  outcome text not null default 'open',
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_setup_attempts_user on public.ai_setup_attempts (user_id, started_at);
create index ai_setup_attempts_started on public.ai_setup_attempts (started_at);

create table public.usage_opt_outs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Nobody reads or writes these directly: only the functions below and the server can.
alter table public.usage_days enable row level security;
alter table public.ai_setup_attempts enable row level security;
alter table public.usage_opt_outs enable row level security;
revoke all on public.usage_days, public.ai_setup_attempts, public.usage_opt_outs from anon, authenticated;

create function public.record_usage(p_event text, p_platform text, p_version text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or exists (select 1 from public.usage_opt_outs o where o.user_id = me) then return; end if;
  if p_event is null or p_event not in ('app_opened', 'setup_step_2', 'setup_step_3', 'setup_step_4', 'setup_finished',
      'setup_no_location', 'ask_ai_opened', 'post_shared')
    or p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'Unknown usage event' using errcode = '22023';
  end if;
  delete from public.usage_days where day < current_date - 365;
  insert into public.usage_days as d (user_id, event, platform, app_version)
  values (me, p_event, p_platform, left(coalesce(p_version, ''), 20))
  on conflict (user_id, day, event, platform)
  do update set times = least(d.times + 1, 10000), app_version = excluded.app_version;
end $$;

-- p_furthest: 0 opened, 1 signing in, 2 waiting for the emailed code, 3 signed in, 4 adding Via-MX, 5 allowing access, 6 connected.
create function public.record_ai_setup(
  p_attempt uuid, p_provider text, p_platform text, p_version text,
  p_first_setup boolean, p_guided boolean, p_furthest integer, p_had_error boolean, p_outcome text
)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or exists (select 1 from public.usage_opt_outs o where o.user_id = me) then return; end if;
  if p_attempt is null
    or p_provider is null or p_provider not in ('claude', 'chatgpt', 'grok')
    or p_platform is null or p_platform not in ('ios', 'android')
    or p_furthest is null or p_furthest not between 0 and 6
    or p_outcome is null or p_outcome not in ('open', 'connected', 'skipped', 'switched', 'closed', 'error') then
    raise exception 'Unknown setup step' using errcode = '22023';
  end if;
  delete from public.ai_setup_attempts where started_at < now() - interval '365 days';
  if not exists (select 1 from public.ai_setup_attempts a where a.id = p_attempt)
    and (select count(*) from public.ai_setup_attempts a where a.user_id = me and a.started_at > now() - interval '1 day') >= 200 then
    return;
  end if;
  insert into public.ai_setup_attempts as a
    (id, user_id, provider, platform, app_version, first_setup, guided, furthest, had_error, outcome)
  values (p_attempt, me, p_provider, p_platform, left(coalesce(p_version, ''), 20), coalesce(p_first_setup, false),
    coalesce(p_guided, false), p_furthest, coalesce(p_had_error, false), p_outcome)
  on conflict (id) do update set
    guided = a.guided or excluded.guided,
    -- The app works out the furthest step, and may correct one it misread while a page was loading.
    furthest = excluded.furthest,
    had_error = a.had_error or excluded.had_error,
    -- Coming back after an ending keeps it until there is a new one.
    outcome = case
      when a.outcome = 'connected' or excluded.outcome = 'open' then a.outcome
      else excluded.outcome end,
    updated_at = now()
  where a.user_id = me;
end $$;

create function public.usage_sharing()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not exists (select 1 from public.usage_opt_outs o where o.user_id = auth.uid())
$$;

create function public.set_usage_sharing(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_on then
    delete from public.usage_opt_outs where user_id = me;
  else
    insert into public.usage_opt_outs (user_id) values (me) on conflict do nothing;
    delete from public.usage_days where user_id = me;
    delete from public.ai_setup_attempts where user_id = me;
  end if;
end $$;

revoke all on function public.record_usage(text, text, text) from public, anon;
revoke all on function public.record_ai_setup(uuid, text, text, text, boolean, boolean, integer, boolean, text) from public, anon;
revoke all on function public.usage_sharing() from public, anon;
revoke all on function public.set_usage_sharing(boolean) from public, anon;
grant execute on function public.record_usage(text, text, text) to authenticated;
grant execute on function public.record_ai_setup(uuid, text, text, text, boolean, boolean, integer, boolean, text) to authenticated;
grant execute on function public.usage_sharing() to authenticated;
grant execute on function public.set_usage_sharing(boolean) to authenticated;

-- Totals for the owner's private page. Leaves out the owner, our own test accounts and Google's app testers.
create function public.usage_summary(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with people as (
    select u.id, u.created_at, coalesce(p.onboarding_completed, false) as set_up
    from auth.users u left join public.profiles p on p.id = u.id
    where u.id <> p_owner
      and coalesce(u.email, '') !~* '(@example\.com|cloudtestlabaccounts\.com)$'
      and coalesce(u.email, '') !~* '^[a-z]+\.[0-9]{5}@gmail\.com$'
  ), tries as (
    select a.*, a.outcome = 'connected' or exists (
        select 1 from public.oauth_tokens t
        where t.user_id = a.user_id and t.created_at >= a.started_at and t.created_at < a.started_at + interval '1 day'
          and case a.provider
            when 'claude' then t.client_name ~* '(claude|anthropic)' and t.client_name !~* '\mcode\M'
            when 'chatgpt' then t.client_name ~* '(chatgpt|openai)'
            else t.client_name ~* '(grok|\mx\.?ai\M)' end
      ) as worked,
      exists (
        select 1 from public.ai_events e
        where e.user_id = a.user_id and e.created_at >= a.started_at and e.tool_name in ('add_place', 'bulk_add_places')
      ) as saved_place
    from public.ai_setup_attempts a join people on people.id = a.user_id
  )
  select jsonb_build_object(
    'people', (select count(*) from people),
    'newThisWeek', (select count(*) from people where created_at > now() - interval '7 days'),
    'openedThisWeek', (select count(distinct d.user_id) from public.usage_days d join people on people.id = d.user_id
      where d.event = 'app_opened' and d.day > current_date - 7),
    'finishedSetup', (select count(*) from people where set_up),
    'withMap', (select count(*) from people where exists (select 1 from public.maps m where m.owner_id = people.id)),
    'triedAi', (select count(distinct user_id) from tries),
    'withAi', (select count(*) from people where exists (
      select 1 from public.oauth_tokens t where t.user_id = people.id and t.revoked_at is null)),
    'withPlace', (select count(*) from people where exists (
      select 1 from public.places p join public.maps m on m.id = p.map_id where m.owner_id = people.id)),
    'steps', (select coalesce(jsonb_object_agg(event, n), '{}'::jsonb) from (
      select d.event, count(distinct d.user_id) as n from public.usage_days d join people on people.id = d.user_id
      where d.day > current_date - 30 group by d.event) s),
    'attempts', (select coalesce(jsonb_agg(row_to_json(t) order by t.started_at desc), '[]'::jsonb) from (
      select started_at, provider, platform, app_version, first_setup, worked, saved_place, had_error,
        case when worked then 6 else furthest end as furthest,
        case when worked then 'connected' else outcome end as outcome,
        dense_rank() over (order by user_id) as person
      from tries order by started_at desc limit 50) t)
  )
$$;
revoke all on function public.usage_summary(uuid) from public, anon, authenticated;
grant execute on function public.usage_summary(uuid) to service_role;
