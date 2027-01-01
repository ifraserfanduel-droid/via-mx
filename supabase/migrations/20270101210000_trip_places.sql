-- Trips can use places that live in someone's cities, without copying them.
-- The place stays in its city: a link puts it on the trip, and removing the link leaves the place alone.

create table public.trip_places (
  map_id uuid not null references public.maps (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- Off unless the place's owner chooses to show their personal notes to the trip.
  share_notes boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (map_id, place_id)
);
create index trip_places_place_idx on public.trip_places (place_id);

alter table public.trip_places enable row level security;
revoke all on public.trip_places from anon, authenticated;
grant select, insert, delete on public.trip_places to authenticated;
grant update (share_notes) on public.trip_places to authenticated;
grant all on public.trip_places to service_role;

create function public.owns_city_place(target_place uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.places p join public.maps m on m.id = p.map_id
    where p.id = target_place and m.kind = 'hometown' and m.owner_id = auth.uid()
  );
$$;

create function public.can_plan_trip(target_map uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.user_has_map_access(target_map, true)
    and exists (select 1 from public.maps m where m.id = target_map and m.kind = 'trip');
$$;

create policy trip_places_select on public.trip_places for select to authenticated
  using (public.user_has_map_access(map_id, false));
create policy trip_places_select_own on public.trip_places for select to authenticated
  using (public.owns_city_place(place_id));
-- Only the owner of a place can put it on a trip, and only on a trip they can plan.
create policy trip_places_insert on public.trip_places for insert to authenticated
  with check (added_by = (select auth.uid()) and public.owns_city_place(place_id) and public.can_plan_trip(map_id));
create policy trip_places_update on public.trip_places for update to authenticated
  using (public.owns_city_place(place_id)) with check (public.owns_city_place(place_id));
create policy trip_places_delete on public.trip_places for delete to authenticated
  using (public.owns_city_place(place_id) or public.can_plan_trip(map_id));

-- The linked places as people on the trip may see them. Their own row would show everything, so members
-- never read it directly: personal notes stay hidden unless shared, and the city is named only to its owner.
create function public.linked_trip_places(p_map_id uuid) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'place', (to_jsonb(p) - array['personal_notes', 'is_favorite', 'visited_on', 'list_id', 'map_id', 'added_by', 'composition'])
      || jsonb_build_object(
        'map_id', t.map_id,
        'added_by', t.added_by,
        'composition', case when mine.yes then p.composition else p.composition - 'note' end,
        'personal_notes', case when mine.yes or t.share_notes then coalesce((select n.body from public.my_place_notes n where n.place_id = p.id and n.user_id = home.owner_id), p.personal_notes) end,
        'is_favorite', mine.yes and p.is_favorite,
        'visited_on', case when mine.yes then p.visited_on end
      ),
    'list', jsonb_build_object('name', l.name, 'emoji', l.emoji, 'color', l.color),
    'mine', mine.yes,
    'share_notes', t.share_notes,
    'home_map_id', case when mine.yes then p.map_id end
  )
  from public.trip_places t
  join public.places p on p.id = t.place_id
  join public.maps home on home.id = p.map_id
  join public.lists l on l.id = p.list_id
  cross join lateral (select home.owner_id = auth.uid() as yes) mine
  where t.map_id = p_map_id and public.user_has_map_access(p_map_id, false)
  order by p.name, p.id;
$$;

-- A plan can only use places on its own map, or linked to it.
create function private.check_stop_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.trip_days d
    where d.id = new.day_id and (
      exists (select 1 from public.places p where p.id = new.place_id and p.map_id = d.map_id)
      or exists (select 1 from public.trip_places t where t.place_id = new.place_id and t.map_id = d.map_id)
    )
  ) then
    raise exception 'Add this place to the trip first.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger stops_check_place before insert or update of place_id, day_id on public.itinerary_stops
for each row execute function private.check_stop_place();

-- Taking a place off a trip takes it out of that trip's plan too.
create function private.unplan_trip_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.itinerary_stops s using public.trip_days d
  where d.id = s.day_id and d.map_id = old.map_id and s.place_id = old.place_id;
  return old;
end;
$$;
create trigger trip_places_unplan after delete on public.trip_places
for each row execute function private.unplan_trip_place();

-- Someone who leaves a trip, or is removed, takes their places with them.
create function private.take_places_off_trip() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trip_places t using public.places p, public.maps home
  where t.map_id = old.map_id and p.id = t.place_id and home.id = p.map_id and home.owner_id = old.user_id
    and not exists (select 1 from public.maps trip where trip.id = old.map_id and trip.owner_id = old.user_id);
  return old;
end;
$$;
create trigger map_members_take_places after delete on public.map_members
for each row execute function private.take_places_off_trip();

-- Undo and city collecting, now that a place can be on a trip as well.

CREATE OR REPLACE FUNCTION private.keep_deleted_place()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  kept_list public.lists;
begin
  if not exists (select 1 from public.maps m where m.id = old.map_id) then
    return old;
  end if;
  select * into kept_list from public.lists l where l.id = old.list_id;
  insert into public.deleted_places (place_id, map_id, name, list_name, data)
  values (old.id, old.map_id, old.name, kept_list.name, jsonb_build_object(
    'place', to_jsonb(old),
    'list', to_jsonb(kept_list),
    'stops', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.itinerary_stops s where s.place_id = old.id),
    'notes', (select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.place_notes n where n.place_id = old.id),
    'my_notes', (select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.my_place_notes n where n.place_id = old.id),
    'sources', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.place_sources s where s.place_id = old.id),
    'links', (select coalesce(jsonb_agg(to_jsonb(k)), '[]') from public.note_sources k join public.place_notes n on n.id = k.note_id where n.place_id = old.id),
    'shares', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.map_share_places s where s.place_id = old.id),
    'trips', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.trip_places t where t.place_id = old.id),
    'base_days', (select coalesce(jsonb_agg(d.id), '[]') from public.trip_days d where d.base_place_id = old.id)
  ))
  on conflict (place_id) do update set name = excluded.name, list_name = excluded.list_name, data = excluded.data, map_id = excluded.map_id, deleted_at = now();
  return old;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restore_deleted_place(p_place_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  kept public.deleted_places;
  place public.places;
  target_list uuid;
  own_note text;
begin
  select * into kept from public.deleted_places d
  where d.place_id = p_place_id and d.deleted_at > now() - interval '30 days'
  for update;
  if kept.place_id is null or not public.user_has_map_access(kept.map_id, true) then
    raise exception 'That place can no longer be put back.' using errcode = 'P0002';
  end if;
  place := jsonb_populate_record(null::public.places, kept.data -> 'place');
  place.map_id := kept.map_id;
  if place.google_place_id is not null and exists (
    select 1 from public.places p where p.map_id = kept.map_id and p.google_place_id = place.google_place_id
  ) then
    raise exception 'That place is already back on this map.' using errcode = 'P0003';
  end if;

  select l.id into target_list from public.lists l
  where l.map_id = kept.map_id and (l.id = place.list_id or lower(l.name) = lower(kept.list_name))
  order by (l.id = place.list_id) desc limit 1;
  if target_list is null then
    insert into public.lists select (jsonb_populate_record(null::public.lists, kept.data -> 'list')).*
    returning id into target_list;
  end if;

  place.list_id := target_list;
  if not exists (select 1 from auth.users u where u.id = place.added_by) then place.added_by := null; end if;
  -- A note kept on the place itself was its owner's, even if the map has been shared since.
  if private.others_can_see(place.map_id) then
    own_note := nullif(btrim(place.personal_notes), '');
    place.personal_notes := null;
  end if;
  insert into public.places select (place).*;
  insert into public.my_place_notes
  select n.* from jsonb_populate_recordset(null::public.my_place_notes, coalesce(kept.data -> 'my_notes', '[]')) n
  join auth.users u on u.id = n.user_id;
  if own_note is not null then
    insert into public.my_place_notes (place_id, user_id, body)
    select place.id, m.owner_id, own_note from public.maps m where m.id = place.map_id
    on conflict do nothing;
  end if;

  -- Back on the trips that used it, where its owner is still part of the trip.
  insert into public.trip_places
  select (jsonb_populate_record(t, jsonb_build_object('added_by', u.id))).*
  from jsonb_populate_recordset(null::public.trip_places, coalesce(kept.data -> 'trips', '[]')) t
  join public.maps trip on trip.id = t.map_id
  join public.maps home on home.id = kept.map_id
  left join auth.users u on u.id = t.added_by
  where trip.owner_id = home.owner_id
    or exists (select 1 from public.map_members mm where mm.map_id = trip.id and mm.user_id = home.owner_id);

  insert into public.itinerary_stops
  select s.* from jsonb_populate_recordset(null::public.itinerary_stops, kept.data -> 'stops') s
  join public.trip_days d on d.id = s.day_id
  where d.map_id = kept.map_id
    or exists (select 1 from public.trip_places t where t.map_id = d.map_id and t.place_id = s.place_id);

  -- People who have since deleted their account are not named again.
  insert into public.place_notes
  select (jsonb_populate_record(n, jsonb_build_object('added_by', u.id))).*
  from jsonb_populate_recordset(null::public.place_notes, kept.data -> 'notes') n
  left join auth.users u on u.id = n.added_by;

  insert into public.place_sources
  select (jsonb_populate_record(s, jsonb_build_object('added_by', u.id))).*
  from jsonb_populate_recordset(null::public.place_sources, kept.data -> 'sources') s
  left join auth.users u on u.id = s.added_by;

  insert into public.note_sources
  select k.* from jsonb_populate_recordset(null::public.note_sources, kept.data -> 'links') k;

  insert into public.map_share_places
  select s.* from jsonb_populate_recordset(null::public.map_share_places, kept.data -> 'shares') s
  join public.map_shares m on m.id = s.share_id;

  update public.trip_days d set base_place_id = place.id
  where d.map_id = kept.map_id and d.base_place_id is null
    and d.id in (select value::uuid from jsonb_array_elements_text(kept.data -> 'base_days'));

  delete from public.deleted_places d where d.place_id = p_place_id;
  return place.id;
end;
$function$;

CREATE OR REPLACE FUNCTION private.collect_places_for_city()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  waiting uuid;
  old_list public.lists;
  new_list uuid;
  moving uuid[];
begin
  if new.kind <> 'hometown' or new.is_everywhere or (new.center_lat = 0 and new.center_lng = 0) then
    return new;
  end if;
  select m.id into waiting from public.maps m where m.owner_id = new.owner_id and m.is_everywhere;
  if waiting is null then return new; end if;

  for old_list in select * from public.lists l where l.map_id = waiting order by l.sort_order loop
    -- A place in this map's own plan or a shared version stays put. One used by a trip can move: the trip follows it.
    select array_agg(p.id) into moving from public.places p
    where p.list_id = old_list.id
      and private.km_between(p.lat, p.lng, new.center_lat, new.center_lng) <= 30
      and not exists (select 1 from public.itinerary_stops s join public.trip_days d on d.id = s.day_id where s.place_id = p.id and d.map_id = waiting)
      and not exists (select 1 from public.map_share_places s where s.place_id = p.id);
    continue when moving is null;

    new_list := gen_random_uuid();
    insert into public.lists
    select (jsonb_populate_record(old_list, jsonb_build_object('id', new_list, 'map_id', new.id, 'created_at', now()))).*;
    update public.places set map_id = new.id, list_id = new_list where id = any (moving);
    update public.place_sources set map_id = new.id where place_id = any (moving);
    delete from public.lists l where l.id = old_list.id and not exists (select 1 from public.places p where p.list_id = l.id);
  end loop;
  return new;
end;
$function$;

revoke all on function public.owns_city_place(uuid), public.can_plan_trip(uuid), public.linked_trip_places(uuid) from public, anon;
grant execute on function public.owns_city_place(uuid), public.can_plan_trip(uuid), public.linked_trip_places(uuid) to authenticated, service_role;
revoke all on function private.check_stop_place(), private.unplan_trip_place(), private.take_places_off_trip() from public, anon, authenticated;
