-- Phase 2 proposals. A generated or swapped plan is stored here until the
-- traveller accepts or discards it. Accepting is what writes itinerary_stops.
-- Also pins the search_path on place_sources_map_matches (advisor: mutable search_path).

create table if not exists public.plan_proposals (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('generate', 'regenerate', 'swap')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'discarded', 'failed')),
  input jsonb not null default '{}'::jsonb check (jsonb_typeof(input) = 'object'),
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  model text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create index if not exists plan_proposals_map_idx on public.plan_proposals (map_id, created_at desc);
create index if not exists plan_proposals_user_idx on public.plan_proposals (created_by, created_at desc);

alter table public.plan_proposals enable row level security;

drop policy if exists plan_proposals_select_member on public.plan_proposals;
create policy plan_proposals_select_member on public.plan_proposals
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists plan_proposals_insert_editor on public.plan_proposals;
create policy plan_proposals_insert_editor on public.plan_proposals
for insert to authenticated
with check (
  public.user_has_map_access(map_id, true)
  and created_by = (select auth.uid())
);

drop policy if exists plan_proposals_update_editor on public.plan_proposals;
create policy plan_proposals_update_editor on public.plan_proposals
for update to authenticated
using (public.user_has_map_access(map_id, true))
with check (public.user_has_map_access(map_id, true));

drop policy if exists plan_proposals_delete_editor on public.plan_proposals;
create policy plan_proposals_delete_editor on public.plan_proposals
for delete to authenticated
using (public.user_has_map_access(map_id, true));

revoke all on public.plan_proposals from anon, authenticated;
grant select, insert, update, delete on public.plan_proposals to authenticated;

alter function public.place_sources_map_matches() set search_path = public;
