-- A shared version leaves out why each pin was chosen, which the maker's assistant wrote for them.

create or replace function public.shared_map(share_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'map', jsonb_build_object(
      'id', s.id, 'title', s.title, 'slug', s.slug, 'kind', 'hometown',
      'destination', m.destination, 'cover_emoji', m.cover_emoji, 'is_public', true, 'share_scope', 'all',
      'center_lat', middle.lat, 'center_lng', middle.lng, 'country_code', m.country_code,
      'created_at', s.created_at, 'updated_at', s.updated_at,
      'creator_name', pr.display_name
    ),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'map_id', s.id, 'list_id', p.list_id, 'google_place_id', p.google_place_id,
        'name', p.name, 'address', p.address, 'lat', p.lat, 'lng', p.lng, 'rating', p.rating,
        'user_ratings_total', p.user_ratings_total, 'price_level', p.price_level, 'weekday_hours', p.weekday_hours,
        'website', p.website, 'phone', p.phone, 'google_maps_url', p.google_maps_url, 'tags', p.tags,
        'icon', p.icon, 'composition', p.composition - 'note', 'photo_refs', p.photo_refs,
        'research_notes', case when s.include_notes then p.research_notes end,
        'visited', false, 'is_favorite', false, 'created_at', p.created_at, 'updated_at', p.updated_at
      ) order by p.name)
      from public.map_share_places sp join public.places p on p.id = sp.place_id
      where sp.share_id = s.id and p.map_id = s.map_id
    ), '[]'::jsonb),
    'lists', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'map_id', s.id, 'name', l.name, 'emoji', l.emoji, 'color', l.color,
        'sort_order', l.sort_order, 'created_at', l.created_at
      ) order by l.sort_order, l.name)
      from public.lists l
      where l.map_id = s.map_id and exists (
        select 1 from public.map_share_places sp join public.places p on p.id = sp.place_id
        where sp.share_id = s.id and p.list_id = l.id
      )
    ), '[]'::jsonb)
  )
  from public.map_shares s
  join public.maps m on m.id = s.map_id
  join public.profiles pr on pr.id = s.owner_id
  cross join lateral (
    select coalesce(avg(p.lat), 0) as lat, coalesce(avg(p.lng), 0) as lng
    from public.map_share_places sp join public.places p on p.id = sp.place_id
    where sp.share_id = s.id
  ) as middle
  where (s.slug = share_key or s.id::text = share_key)
    and s.is_public and not s.moderation_hidden and not m.moderation_hidden;
$$;

-- A place in Recently deleted keeps its id, so nobody can use that id on another map to replace or block it.
create function private.keep_deleted_ids_apart() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.deleted_places d where d.place_id = new.id and d.map_id <> new.map_id) then
    raise exception 'That place is in another map''s recently deleted list.' using errcode = 'unique_violation';
  end if;
  return new;
end;
$$;
revoke all on function private.keep_deleted_ids_apart() from public, anon, authenticated;
create trigger places_deleted_ids_apart before insert on public.places
for each row execute function private.keep_deleted_ids_apart();
