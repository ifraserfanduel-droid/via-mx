-- A deleted place is always put back on the map it was last deleted from, the one access is checked against.

create or replace function private.keep_deleted_place() returns trigger
language plpgsql security definer set search_path = '' as $$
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
    'base_days', (select coalesce(jsonb_agg(d.id), '[]') from public.trip_days d where d.base_place_id = old.id)
  ))
  on conflict (place_id) do update set name = excluded.name, list_name = excluded.list_name, data = excluded.data, map_id = excluded.map_id, deleted_at = now();
  return old;
end;
$$;

create or replace function public.restore_deleted_place(p_place_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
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

  insert into public.itinerary_stops
  select s.* from jsonb_populate_recordset(null::public.itinerary_stops, kept.data -> 'stops') s
  join public.trip_days d on d.id = s.day_id and d.map_id = kept.map_id;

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
$$;
