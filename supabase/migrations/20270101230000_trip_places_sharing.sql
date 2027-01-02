-- Trips and cities, part two: new trip places are filed in the owner's city, anyone on a trip can keep a
-- friend's place, and public trips show linked places without opening the city they come from.

-- The person's own city within 30 km (SAME_CITY_KM in the apps), or else their Everywhere map.
create function private.home_for_place(person uuid, at_lat double precision, at_lng double precision) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  home uuid;
begin
  select m.id into home from public.maps m
  where m.owner_id = person and m.kind = 'hometown' and not m.is_everywhere
    and (m.center_lat <> 0 or m.center_lng <> 0)
    and private.km_between(at_lat, at_lng, m.center_lat, m.center_lng) <= 30
  order by private.km_between(at_lat, at_lng, m.center_lat, m.center_lng), m.created_at limit 1;
  if home is not null then return home; end if;

  insert into public.maps (id, owner_id, title, slug, kind, cover_emoji, is_everywhere)
  values (gen_random_uuid(), person, 'Everywhere', 'everywhere-' || left(replace(gen_random_uuid()::text, '-', ''), 12), 'hometown', 'map', true)
  on conflict (owner_id) where is_everywhere do nothing;
  select m.id into home from public.maps m where m.owner_id = person and m.is_everywhere;
  return home;
end;
$$;

create function private.list_named(target_map uuid, like_list public.lists) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
begin
  select l.id into found_id from public.lists l
  where l.map_id = target_map and lower(btrim(l.name)) = lower(btrim(like_list.name)) order by l.sort_order limit 1;
  if found_id is null then
    insert into public.lists (id, map_id, name, emoji, color, sort_order)
    values (gen_random_uuid(), target_map, like_list.name, like_list.emoji, like_list.color, (select count(*) from public.lists l where l.map_id = target_map))
    returning id into found_id;
  end if;
  return found_id;
end;
$$;

-- Moves places the trip's owner has just added into their city and links them back to the trip.
-- Returns each place's id after the move: it changes only when the city already had that place.
-- Places a friend adds are left on the trip, so nothing happens for anyone but the owner.
-- They also stay on the trip when the city is shared, so a private trip never shows up there.
create function public.file_trip_places(p_map_id uuid, p_place_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  item public.places;
  item_list public.lists;
  home uuid;
  twin uuid;
  filed jsonb := '{}';
begin
  if me is null or coalesce(cardinality(p_place_ids), 0) > 200
    or not exists (select 1 from public.maps m where m.id = p_map_id and m.kind = 'trip' and m.owner_id = me) then
    return filed;
  end if;
  for item in select * from public.places p where p.map_id = p_map_id and p.id = any (p_place_ids) and p.added_by = me for update loop
    home := private.home_for_place(me, item.lat, item.lng);
    -- Other people can see that city, so the place stays on the trip, where you put it.
    continue when private.others_can_see(home);
    twin := null;
    if item.google_place_id is not null then
      select p.id into twin from public.places p where p.map_id = home and p.google_place_id = item.google_place_id order by p.created_at limit 1;
    end if;
    -- A city place in a public version, on another trip people can see, or already showing your notes on this one
    -- would show what was just written, so the trip keeps its own.
    continue when exists (
      select 1 from public.map_share_places sp join public.map_shares s on s.id = sp.share_id where sp.place_id = twin and s.is_public
    ) or exists (
      select 1 from public.trip_places t where t.place_id = twin and (t.map_id <> p_map_id or t.share_notes) and private.others_can_see(t.map_id)
    );
    if twin is null then
      select * into item_list from public.lists l where l.id = item.list_id;
      update public.places set map_id = home, list_id = private.list_named(home, item_list) where id = item.id;
      update public.place_sources set map_id = home where place_id = item.id;
      insert into public.trip_places (map_id, place_id, added_by) values (p_map_id, item.id, me) on conflict do nothing;
    else
      -- Already saved there: the trip uses that one, and what was just written is added to it.
      insert into public.trip_places (map_id, place_id, added_by) values (p_map_id, twin, me) on conflict do nothing;
      update public.places p set
        personal_notes = coalesce(nullif(btrim(p.personal_notes), ''), item.personal_notes),
        research_notes = coalesce(nullif(btrim(p.research_notes), ''), item.research_notes)
      where p.id = twin;
      update public.itinerary_stops set place_id = twin where place_id = item.id;
      update public.trip_days set base_place_id = twin where base_place_id = item.id;
      insert into public.my_place_notes as mine (place_id, user_id, body, shared)
      select twin, n.user_id, n.body, n.shared from public.my_place_notes n where n.place_id = item.id
      on conflict (place_id, user_id) do update set body = private.join_notes(mine.body, excluded.body);
      update public.place_notes set place_id = twin where place_id = item.id;
      update public.place_sources s set place_id = twin, map_id = home where s.place_id = item.id
        and (s.canonical_url is null or not exists (select 1 from public.place_sources o where o.place_id = twin and o.canonical_url = s.canonical_url));
      delete from public.places where id = item.id;
      delete from public.deleted_places where place_id = item.id;
    end if;
    -- In a city only you can see, your note goes back on the place, where older apps look for it.
    update public.places p set personal_notes = private.join_notes(p.personal_notes, n.body) from public.my_place_notes n
    where p.id = coalesce(twin, item.id) and n.place_id = p.id and n.user_id = me and not private.others_can_see(home);
    filed := filed || jsonb_build_object(item.id, coalesce(twin, item.id));
  end loop;
  return filed;
end;
$$;

-- Saves someone else's place from a trip to your own city, or Everywhere. It is your own copy from then on,
-- without their notes to themselves, whether they went, or why their assistant chose its pin.
create function public.keep_trip_place(p_map_id uuid, p_place_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  item public.places;
  item_list public.lists;
  home uuid;
  already boolean;
begin
  if me is null or not public.user_has_map_access(p_map_id, false) then
    raise exception 'You are not on this trip.' using errcode = 'insufficient_privilege';
  end if;
  select p.* into item from public.places p join public.maps m on m.id = p.map_id
  where p.id = p_place_id and (
    (p.map_id = p_map_id and m.kind = 'trip')
    or (m.owner_id <> me and exists (select 1 from public.trip_places t where t.map_id = p_map_id and t.place_id = p.id))
  );
  if item.id is null then
    raise exception 'That place is no longer on this trip.' using errcode = 'no_data_found';
  end if;
  home := private.home_for_place(me, item.lat, item.lng);
  already := exists (
    select 1 from public.places p where p.map_id = home and (
      p.google_place_id = item.google_place_id
      or (item.google_place_id is null and lower(p.name) = lower(item.name) and private.km_between(p.lat, p.lng, item.lat, item.lng) < 0.05)
    )
  );
  if not already then
    select * into item_list from public.lists l where l.id = item.list_id;
    item.id := gen_random_uuid();
    item.map_id := home;
    item.list_id := private.list_named(home, item_list);
    item.personal_notes := null;
    item.composition := item.composition - 'note';
    -- Why it was added was written for the trip, so it isn't shown to people who share your city.
    if private.others_can_see(home) then item.research_notes := null; end if;
    item.visited := false;
    item.visited_on := null;
    item.is_favorite := false;
    item.added_by := me;
    item.created_at := now();
    item.updated_at := now();
    insert into public.places select (item).*;
  end if;
  return (select jsonb_build_object('city', m.title, 'already', already) from public.maps m where m.id = home);
end;
$$;

-- Whether a visitor who isn't on the trip may see a linked place: the trip is public and shares it.
create function private.trip_shows_place(target_map uuid, was_visited boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.maps m
    where m.id = target_map and m.kind = 'trip' and m.is_public and not m.moderation_hidden
      and (m.share_scope = 'all' or was_visited)
  );
$$;

create or replace function public.linked_trip_places(p_map_id uuid) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'place', (to_jsonb(p) - array['personal_notes', 'research_notes', 'is_favorite', 'visited_on', 'list_id', 'map_id', 'added_by', 'composition'])
      || jsonb_build_object(
        'map_id', t.map_id,
        'added_by', case when who.on_trip then t.added_by end,
        'composition', case when who.mine then p.composition else p.composition - 'note' end,
        -- The public never sees notes written for a city that isn't public itself.
        'research_notes', case when who.on_trip then p.research_notes end,
        'personal_notes', case when who.mine or (who.on_trip and t.share_notes) then coalesce((select n.body from public.my_place_notes n where n.place_id = p.id and n.user_id = home.owner_id), p.personal_notes) end,
        'is_favorite', who.mine and p.is_favorite,
        'visited_on', case when who.mine then p.visited_on end
      ),
    'list', jsonb_build_object('name', l.name, 'emoji', l.emoji, 'color', l.color),
    'mine', who.mine,
    'share_notes', t.share_notes,
    'home_map_id', case when who.mine then p.map_id end
  )
  from public.trip_places t
  join public.places p on p.id = t.place_id
  join public.maps home on home.id = p.map_id
  join public.lists l on l.id = p.list_id
  cross join lateral (
    select coalesce(home.owner_id = auth.uid(), false) as mine, coalesce(public.user_has_map_access(p_map_id, false), false) as on_trip
  ) who
  where t.map_id = p_map_id and (who.on_trip or private.trip_shows_place(p_map_id, p.visited))
  order by p.name, p.id;
$$;

-- What the photo route needs for a linked place, for anyone who can see it on a trip.
create function public.trip_place_photos(p_place_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('google_place_id', p.google_place_id, 'photo_refs', p.photo_refs)
  from public.places p
  where p.id = p_place_id and exists (
    select 1 from public.trip_places t
    where t.place_id = p.id and (coalesce(public.user_has_map_access(t.map_id, false), false) or private.trip_shows_place(t.map_id, p.visited))
  );
$$;

-- A public trip's day plan includes its linked places.
create function public.public_trip_stop(target_day uuid, target_place uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_days d
    join public.trip_places t on t.map_id = d.map_id and t.place_id = target_place
    join public.places p on p.id = t.place_id
    where d.id = target_day and private.trip_shows_place(d.map_id, p.visited)
  );
$$;
create policy stops_select_linked on public.itinerary_stops for select to anon, authenticated
  using (public.public_trip_stop(day_id, place_id));

-- Public trips can't carry words that public maps don't allow, whichever way a place gets there.
create function private.linked_text_blocked(target_place uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_objectionable(concat_ws(' ', p.name, private.place_labels(p.address, p.tags), l.name))
  from public.places p join public.lists l on l.id = p.list_id where p.id = target_place;
$$;

create function private.filter_public_trip() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  blocked boolean := false;
begin
  if tg_table_name = 'maps' then
    blocked := new.is_public and exists (select 1 from public.trip_places t where t.map_id = new.id and private.linked_text_blocked(t.place_id));
  elsif tg_table_name = 'trip_places' then
    blocked := exists (select 1 from public.maps m where m.id = new.map_id and m.is_public) and private.linked_text_blocked(new.place_id);
  elsif tg_table_name = 'places' then
    blocked := exists (select 1 from public.trip_places t join public.maps m on m.id = t.map_id where t.place_id = new.id and m.is_public)
      and private.linked_text_blocked(new.id);
  else
    blocked := private.is_objectionable(new.name) and exists (
      select 1 from public.places p join public.trip_places t on t.place_id = p.id join public.maps m on m.id = t.map_id
      where p.list_id = new.id and m.is_public
    );
  end if;
  if blocked then
    raise exception 'This trip has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger maps_public_trip_filter after update of is_public on public.maps for each row execute function private.filter_public_trip();
create trigger trip_places_public_filter after insert on public.trip_places for each row execute function private.filter_public_trip();
create trigger places_public_trip_filter after update of name, address, tags, list_id on public.places for each row execute function private.filter_public_trip();
create trigger lists_public_trip_filter after update of name on public.lists for each row execute function private.filter_public_trip();

revoke all on function private.home_for_place(uuid, double precision, double precision), private.list_named(uuid, public.lists),
  private.trip_shows_place(uuid, boolean), private.linked_text_blocked(uuid), private.filter_public_trip() from public, anon, authenticated;
revoke all on function public.file_trip_places(uuid, uuid[]), public.keep_trip_place(uuid, uuid), public.trip_place_photos(uuid), public.public_trip_stop(uuid, uuid) from public, anon;
grant execute on function public.file_trip_places(uuid, uuid[]), public.keep_trip_place(uuid, uuid) to authenticated, service_role;
grant execute on function public.linked_trip_places(uuid), public.trip_place_photos(uuid), public.public_trip_stop(uuid, uuid) to anon, authenticated, service_role;

-- Someone's AI assistant reaches the database through the server, not as them. This runs the trip functions as that
-- person, so the same rules decide what they see and change. Only the server can call it.
create function public.trip_places_for(p_user uuid, p_action text, p_map_id uuid default null, p_place_ids uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  done integer;
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  case p_action
    when 'ready' then return 'true';
    when 'list' then
      if not coalesce(public.user_has_map_access(p_map_id, false), false) then return '[]'; end if;
      return (select coalesce(jsonb_agg(item), '[]') from public.linked_trip_places(p_map_id) item);
    when 'find' then
      return (
        select item from public.trip_places t cross join lateral public.linked_trip_places(t.map_id) item
        where t.place_id = p_place_ids[1] and public.user_has_map_access(t.map_id, false) and item->'place'->>'id' = p_place_ids[1]::text
        limit 1
      );
    when 'file' then return public.file_trip_places(p_map_id, p_place_ids);
    when 'link' then
      if not public.can_plan_trip(p_map_id) or exists (select 1 from unnest(p_place_ids) id where not public.owns_city_place(id)) then
        raise exception 'Only your own saved places can go on a trip you can edit.' using errcode = 'insufficient_privilege';
      end if;
      insert into public.trip_places (map_id, place_id, added_by) select p_map_id, id, p_user from unnest(p_place_ids) id on conflict do nothing;
    when 'unlink' then
      delete from public.trip_places t where t.map_id = p_map_id and t.place_id = any (p_place_ids)
        and (public.owns_city_place(t.place_id) or public.can_plan_trip(t.map_id));
    when 'uses' then
      return (
        select coalesce(jsonb_agg(distinct m.title), '[]') from public.trip_places t join public.maps m on m.id = t.map_id
        where t.place_id = any (p_place_ids) and public.owns_city_place(t.place_id)
      );
  end case;
  get diagnostics done = row_count;
  return to_jsonb(done);
end;
$$;
revoke all on function public.trip_places_for(uuid, text, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.trip_places_for(uuid, text, uuid, uuid[]) to service_role;
