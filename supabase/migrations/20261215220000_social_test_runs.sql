-- Isolated social-discovery test runs. Results never touch maps/places.
-- Users bring their own AI via MCP; Via-MX only stores what that AI saves here.

create table if not exists public.social_test_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  area_query text not null check (char_length(area_query) between 1 and 160),
  ai_name text not null check (char_length(ai_name) between 1 and 40),
  status text not null default 'active' check (status in ('active', 'cleared')),
  created_at timestamptz not null default now()
);

create index if not exists social_test_runs_user_idx
  on public.social_test_runs (user_id, created_at desc);

create table if not exists public.social_test_places (
  id uuid primary key default gen_random_uuid(),
  test_run_id uuid not null references public.social_test_runs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  creator_says text check (creator_says is null or char_length(creator_says) <= 500),
  sources jsonb not null default '[]'::jsonb
    check (jsonb_typeof(sources) = 'array'),
  created_at timestamptz not null default now()
);

create index if not exists social_test_places_run_idx
  on public.social_test_places (test_run_id, created_at asc);

alter table public.social_test_runs enable row level security;
alter table public.social_test_places enable row level security;

drop policy if exists social_test_runs_select_own on public.social_test_runs;
create policy social_test_runs_select_own on public.social_test_runs
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists social_test_runs_insert_own on public.social_test_runs;
create policy social_test_runs_insert_own on public.social_test_runs
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists social_test_runs_update_own on public.social_test_runs;
create policy social_test_runs_update_own on public.social_test_runs
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists social_test_runs_delete_own on public.social_test_runs;
create policy social_test_runs_delete_own on public.social_test_runs
for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists social_test_places_select_own on public.social_test_places;
create policy social_test_places_select_own on public.social_test_places
for select to authenticated
using (
  exists (
    select 1 from public.social_test_runs r
    where r.id = test_run_id and r.user_id = (select auth.uid())
  )
);

drop policy if exists social_test_places_insert_own on public.social_test_places;
create policy social_test_places_insert_own on public.social_test_places
for insert to authenticated
with check (
  exists (
    select 1 from public.social_test_runs r
    where r.id = test_run_id and r.user_id = (select auth.uid()) and r.status = 'active'
  )
);

drop policy if exists social_test_places_delete_own on public.social_test_places;
create policy social_test_places_delete_own on public.social_test_places
for delete to authenticated
using (
  exists (
    select 1 from public.social_test_runs r
    where r.id = test_run_id and r.user_id = (select auth.uid())
  )
);

revoke all on public.social_test_runs from anon, authenticated;
revoke all on public.social_test_places from anon, authenticated;
grant select, insert, update, delete on public.social_test_runs to authenticated;
grant select, insert, delete on public.social_test_places to authenticated;
