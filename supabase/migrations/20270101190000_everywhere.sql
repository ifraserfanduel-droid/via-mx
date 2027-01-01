-- Everywhere: one map per person for places saved somewhere they have no city for yet.
-- It is stored as a city, because app versions already installed show any other kind as a trip.

alter table public.maps add column is_everywhere boolean not null default false;
alter table public.maps add constraint maps_everywhere_check
  check (not is_everywhere or (kind = 'hometown' and not is_public));
create unique index maps_one_everywhere_idx on public.maps (owner_id) where is_everywhere;

create function private.km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )));
$$;

-- A new city collects what was waiting for it in Everywhere, however it was made: website, phone or AI.
-- 30 km matches SAME_CITY_KM in the apps.
create function private.collect_places_for_city() returns trigger
language plpgsql security definer set search_path = '' as $$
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
    -- A place in a plan or a shared version stays where that plan or version expects it.
    select array_agg(p.id) into moving from public.places p
    where p.list_id = old_list.id
      and private.km_between(p.lat, p.lng, new.center_lat, new.center_lng) <= 30
      and not exists (select 1 from public.itinerary_stops s where s.place_id = p.id)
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
$$;

create trigger maps_collect_places after insert on public.maps
for each row execute function private.collect_places_for_city();

revoke all on function private.km_between(double precision, double precision, double precision, double precision) from public, anon, authenticated;
revoke all on function private.collect_places_for_city() from public, anon, authenticated;
