-- Preferred assistant, an optional saved chat URL per map, and a history of
-- prompts the traveler launched plus edits their AI made through MCP.
-- Idempotent so it can be applied on a database that already has taste profiles.

alter table public.profiles
  add column if not exists preferred_ai text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_preferred_ai_check'
  ) then
    alter table public.profiles
      add constraint profiles_preferred_ai_check
      check (preferred_ai is null or preferred_ai in ('claude', 'chatgpt', 'grok'));
  end if;
end
$$;

alter table public.maps
  add column if not exists ai_thread_url text;

create table if not exists public.ai_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  map_id uuid references public.maps (id) on delete cascade,
  kind text not null check (kind in ('prompt_launched', 'mcp_action')),
  provider text not null default 'ai',
  summary text not null,
  prompt_text text,
  tool_name text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_events_user_map_created_idx
  on public.ai_events (user_id, map_id, created_at desc);

create index if not exists ai_events_user_created_idx
  on public.ai_events (user_id, created_at desc);

alter table public.ai_events enable row level security;

drop policy if exists ai_events_select_own on public.ai_events;
create policy ai_events_select_own on public.ai_events
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists ai_events_insert_own on public.ai_events;
create policy ai_events_insert_own on public.ai_events
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists ai_events_delete_own on public.ai_events;
create policy ai_events_delete_own on public.ai_events
for delete to authenticated
using (user_id = (select auth.uid()));

grant select, insert, delete on public.ai_events to authenticated;
