-- Shared trips: collaborators, invite links, and opt-in live locations.
-- Map ownership stays on public.maps.owner_id. The helper reads that column
-- (there is no maps.user_id) plus map_members, as security definer so the
-- policies do not recurse.

create table if not exists public.map_members (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('owner', 'editor', 'viewer')),
  display_name text,
  avatar_color text not null default '#D97706',
  joined_at timestamptz not null default now(),
  unique (map_id, user_id)
);

create table if not exists public.map_invites (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  token text not null unique,
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.map_member_locations (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  accuracy_m double precision,
  heading double precision,
  sharing_until timestamptz,
  status_note text,
  updated_at timestamptz not null default now(),
  unique (map_id, user_id)
);

alter table public.places
  add column if not exists added_by uuid references auth.users (id) on delete set null;

create index if not exists map_members_map_idx on public.map_members (map_id);
create index if not exists map_members_user_idx on public.map_members (user_id);
create index if not exists map_invites_map_idx on public.map_invites (map_id);
create index if not exists map_locations_map_idx on public.map_member_locations (map_id);

create or replace function public.user_has_map_access(p_map_id uuid, p_require_edit boolean default false)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select
    auth.uid() is not null
    and (
      exists (
        select 1
        from public.maps m
        where m.id = p_map_id
          and m.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.map_members mm
        where mm.map_id = p_map_id
          and mm.user_id = auth.uid()
          and (
            not p_require_edit
            or mm.role in ('owner', 'editor')
          )
      )
    );
$fn$;

revoke all on function public.user_has_map_access(uuid, boolean) from public;
grant execute on function public.user_has_map_access(uuid, boolean) to authenticated;

alter table public.map_members enable row level security;
alter table public.map_invites enable row level security;
alter table public.map_member_locations enable row level security;

drop policy if exists maps_select_member on public.maps;
create policy maps_select_member on public.maps
for select to authenticated
using (public.user_has_map_access(id, false));

drop policy if exists lists_select_member on public.lists;
create policy lists_select_member on public.lists
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists lists_insert_editor on public.lists;
create policy lists_insert_editor on public.lists
for insert to authenticated
with check (public.user_has_map_access(map_id, true));

drop policy if exists lists_update_editor on public.lists;
create policy lists_update_editor on public.lists
for update to authenticated
using (public.user_has_map_access(map_id, true))
with check (public.user_has_map_access(map_id, true));

drop policy if exists lists_delete_editor on public.lists;
create policy lists_delete_editor on public.lists
for delete to authenticated
using (public.user_has_map_access(map_id, true));

drop policy if exists places_select_member on public.places;
create policy places_select_member on public.places
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists places_insert_editor on public.places;
create policy places_insert_editor on public.places
for insert to authenticated
with check (public.user_has_map_access(map_id, true));

drop policy if exists places_update_editor on public.places;
create policy places_update_editor on public.places
for update to authenticated
using (public.user_has_map_access(map_id, true))
with check (public.user_has_map_access(map_id, true));

drop policy if exists places_delete_editor on public.places;
create policy places_delete_editor on public.places
for delete to authenticated
using (public.user_has_map_access(map_id, true));

drop policy if exists trip_days_select_member on public.trip_days;
create policy trip_days_select_member on public.trip_days
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists trip_days_insert_editor on public.trip_days;
create policy trip_days_insert_editor on public.trip_days
for insert to authenticated
with check (public.user_has_map_access(map_id, true));

drop policy if exists trip_days_update_editor on public.trip_days;
create policy trip_days_update_editor on public.trip_days
for update to authenticated
using (public.user_has_map_access(map_id, true))
with check (public.user_has_map_access(map_id, true));

drop policy if exists trip_days_delete_editor on public.trip_days;
create policy trip_days_delete_editor on public.trip_days
for delete to authenticated
using (public.user_has_map_access(map_id, true));

drop policy if exists stops_select_member on public.itinerary_stops;
create policy stops_select_member on public.itinerary_stops
for select to authenticated
using (
  exists (
    select 1
    from public.trip_days d
    where d.id = itinerary_stops.day_id
      and public.user_has_map_access(d.map_id, false)
  )
);

drop policy if exists stops_insert_editor on public.itinerary_stops;
create policy stops_insert_editor on public.itinerary_stops
for insert to authenticated
with check (
  exists (
    select 1
    from public.trip_days d
    where d.id = day_id
      and public.user_has_map_access(d.map_id, true)
  )
);

drop policy if exists stops_update_editor on public.itinerary_stops;
create policy stops_update_editor on public.itinerary_stops
for update to authenticated
using (
  exists (
    select 1
    from public.trip_days d
    where d.id = itinerary_stops.day_id
      and public.user_has_map_access(d.map_id, true)
  )
)
with check (
  exists (
    select 1
    from public.trip_days d
    where d.id = itinerary_stops.day_id
      and public.user_has_map_access(d.map_id, true)
  )
);

drop policy if exists stops_delete_editor on public.itinerary_stops;
create policy stops_delete_editor on public.itinerary_stops
for delete to authenticated
using (
  exists (
    select 1
    from public.trip_days d
    where d.id = itinerary_stops.day_id
      and public.user_has_map_access(d.map_id, true)
  )
);

drop policy if exists ai_events_select_member on public.ai_events;
create policy ai_events_select_member on public.ai_events
for select to authenticated
using (map_id is not null and public.user_has_map_access(map_id, false));

drop policy if exists ai_events_insert_editor on public.ai_events;
create policy ai_events_insert_editor on public.ai_events
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and map_id is not null
  and public.user_has_map_access(map_id, true)
);

drop policy if exists ai_events_update_editor on public.ai_events;
create policy ai_events_update_editor on public.ai_events
for update to authenticated
using (map_id is not null and public.user_has_map_access(map_id, true))
with check (map_id is not null and public.user_has_map_access(map_id, true));

drop policy if exists ai_events_delete_editor on public.ai_events;
create policy ai_events_delete_editor on public.ai_events
for delete to authenticated
using (map_id is not null and public.user_has_map_access(map_id, true));

drop policy if exists map_members_select on public.map_members;
create policy map_members_select on public.map_members
for select to authenticated
using (public.user_has_map_access(map_id, false) or user_id = (select auth.uid()));

drop policy if exists map_members_delete on public.map_members;
create policy map_members_delete on public.map_members
for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.maps m
    where m.id = map_members.map_id
      and m.owner_id = (select auth.uid())
  )
);

drop policy if exists map_invites_select on public.map_invites;
create policy map_invites_select on public.map_invites
for select to authenticated
using (
  exists (
    select 1
    from public.maps m
    where m.id = map_invites.map_id
      and m.owner_id = (select auth.uid())
  )
);

drop policy if exists map_invites_insert on public.map_invites;
create policy map_invites_insert on public.map_invites
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1
    from public.maps m
    where m.id = map_id
      and m.owner_id = (select auth.uid())
  )
);

drop policy if exists map_invites_update on public.map_invites;
create policy map_invites_update on public.map_invites
for update to authenticated
using (
  exists (
    select 1
    from public.maps m
    where m.id = map_invites.map_id
      and m.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.maps m
    where m.id = map_invites.map_id
      and m.owner_id = (select auth.uid())
  )
);

drop policy if exists locations_select on public.map_member_locations;
create policy locations_select on public.map_member_locations
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists locations_insert on public.map_member_locations;
create policy locations_insert on public.map_member_locations
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and public.user_has_map_access(map_id, false)
);

drop policy if exists locations_update on public.map_member_locations;
create policy locations_update on public.map_member_locations
for update to authenticated
using (user_id = (select auth.uid()) and public.user_has_map_access(map_id, false))
with check (user_id = (select auth.uid()) and public.user_has_map_access(map_id, false));

drop policy if exists locations_delete on public.map_member_locations;
create policy locations_delete on public.map_member_locations
for delete to authenticated
using (user_id = (select auth.uid()) and public.user_has_map_access(map_id, false));

grant select, delete on public.map_members to authenticated;
grant select, insert, update on public.map_invites to authenticated;
grant select, insert, update, delete on public.map_member_locations to authenticated;
grant update on public.ai_events to authenticated;

do $fn$
begin
  begin
    alter publication supabase_realtime add table public.places;
  exception
    when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.lists;
  exception
    when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.map_member_locations;
  exception
    when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.map_members;
  exception
    when duplicate_object then null;
  end;
end
$fn$;
