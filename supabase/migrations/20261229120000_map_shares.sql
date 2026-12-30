-- Shared versions of a map: a named, hand-picked set of its places.
-- The map itself stays private. Visitors read a version only through shared_map(),
-- so no policy on maps, places or lists changes here.

create table public.map_shares (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  slug text not null unique,
  is_public boolean not null default true,
  -- Off: only people with the link can find it.
  in_discover boolean not null default true,
  include_notes boolean not null default false,
  moderation_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.map_share_places (
  share_id uuid not null references public.map_shares (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  primary key (share_id, place_id)
);

create index map_shares_map_idx on public.map_shares (map_id);
create index map_shares_public_idx on public.map_shares (created_at desc) where is_public;
create index map_share_places_place_idx on public.map_share_places (place_id);

alter table public.map_shares enable row level security;
alter table public.map_share_places enable row level security;

-- Owners can read and delete. Every other write goes through save_map_share().
revoke all on public.map_shares, public.map_share_places from anon, authenticated;
grant select, delete on public.map_shares to authenticated;
grant select on public.map_share_places to authenticated;

create policy map_shares_select_own on public.map_shares
for select to authenticated using (owner_id = (select auth.uid()));

create policy map_shares_delete_own on public.map_shares
for delete to authenticated using (owner_id = (select auth.uid()));

create policy map_share_places_select_own on public.map_share_places
for select to authenticated
using (exists (select 1 from public.map_shares s where s.id = share_id and s.owner_id = (select auth.uid())));

create or replace function public.save_map_share(
  target_map uuid,
  target_share uuid,
  share_title text,
  place_ids uuid[],
  make_public boolean,
  with_notes boolean,
  show_in_discover boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  saved uuid;
  base text;
begin
  if uid is null or not exists (select 1 from public.maps m where m.id = target_map and m.owner_id = uid) then
    raise exception 'Only the owner can share this map.' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(cardinality(place_ids), 0) = 0 then
    raise exception 'Choose at least one place to share.' using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from unnest(place_ids) as chosen (id)
    where not exists (select 1 from public.places p where p.id = chosen.id and p.map_id = target_map)
  ) then
    raise exception 'Some of these places are no longer on this map.' using errcode = 'check_violation';
  end if;
  if private.is_objectionable(share_title) or exists (
    select 1 from public.places p
    join public.lists l on l.id = p.list_id
    where p.id = any (place_ids)
      and private.is_objectionable(concat_ws(' ', p.name, l.name, case when with_notes then p.research_notes end))
  ) then
    raise exception 'This map has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;

  if target_share is null then
    if (select count(*) from public.map_shares s where s.map_id = target_map) >= 20 then
      raise exception 'A map can have up to 20 shared versions.' using errcode = 'check_violation';
    end if;
    base := btrim(regexp_replace(lower(share_title), '[^a-z0-9]+', '-', 'g'), '-');
    insert into public.map_shares (map_id, owner_id, title, slug, is_public, include_notes, in_discover)
    values (
      target_map, uid, btrim(share_title),
      concat_ws('-', nullif(left(base, 50), ''), left(replace(gen_random_uuid()::text, '-', ''), 10)),
      make_public, with_notes, show_in_discover
    )
    returning id into saved;
  else
    update public.map_shares s
    set title = btrim(share_title), is_public = make_public, include_notes = with_notes, in_discover = show_in_discover, updated_at = now()
    where s.id = target_share and s.map_id = target_map and s.owner_id = uid
    returning s.id into saved;
    if saved is null then
      raise exception 'This shared version was not found.' using errcode = 'no_data_found';
    end if;
    delete from public.map_share_places sp where sp.share_id = saved and sp.place_id <> all (place_ids);
  end if;

  insert into public.map_share_places (share_id, place_id)
  select distinct saved, chosen.id from unnest(place_ids) as chosen (id)
  on conflict do nothing;
  return saved;
end;
$$;

revoke all on function public.save_map_share(uuid, uuid, text, uuid[], boolean, boolean, boolean) from public, anon;
grant execute on function public.save_map_share(uuid, uuid, text, uuid[], boolean, boolean, boolean) to authenticated;

-- What a visitor may see. Columns are listed one by one so that a new private column is never shared by accident.
-- Never included: personal notes, visits, favourites, day plans, the trip brief or the private map's id and centre.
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
        'icon', p.icon, 'composition', p.composition - 'rationale', 'photo_refs', p.photo_refs,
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

revoke all on function public.shared_map(text) from public;
grant execute on function public.shared_map(text) to anon, authenticated;

-- Discover for app versions that understand shared versions. discover_maps() stays for older ones.
create or replace function public.discover_shared(city text default null)
returns table (
  id uuid,
  title text,
  slug text,
  destination text,
  cover_emoji text,
  creator_name text,
  place_count bigint,
  created_at timestamptz,
  is_version boolean,
  is_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from (
    select m.id, m.title, m.slug, m.destination, m.cover_emoji, p.display_name,
      (select count(*) from public.places pl where pl.map_id = m.id and (m.share_scope = 'all' or pl.visited)),
      m.created_at, false, coalesce(m.owner_id = auth.uid(), false)
    from public.maps m join public.profiles p on p.id = m.owner_id
    where m.is_public and not m.moderation_hidden
      and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.owner_id)
    union all
    select s.id, s.title, s.slug, m.destination, m.cover_emoji, p.display_name,
      (select count(*) from public.map_share_places sp where sp.share_id = s.id),
      s.created_at, true, coalesce(s.owner_id = auth.uid(), false)
    from public.map_shares s
    join public.maps m on m.id = s.map_id
    join public.profiles p on p.id = s.owner_id
    where s.is_public and s.in_discover and not s.moderation_hidden and not m.moderation_hidden
      and exists (select 1 from public.map_share_places sp where sp.share_id = s.id)
      and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = s.owner_id)
  ) as found (id, title, slug, destination, cover_emoji, creator_name, place_count, created_at, is_version, is_mine)
  where city is null or btrim(city) = ''
    or position(lower(btrim(city)) in lower(coalesce(found.destination, ''))) > 0
    or position(lower(btrim(city)) in lower(found.title)) > 0
  order by found.created_at desc
  limit 80;
$$;

revoke all on function public.discover_shared(text) from public, anon;
grant execute on function public.discover_shared(text) to authenticated;

-- Reporting and blocking work on a shared version too.
alter table public.content_reports add column share_id uuid references public.map_shares (id) on delete set null;

create or replace function private.set_report_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_user_id is null and new.share_id is not null then
    select owner_id into new.target_user_id from public.map_shares where id = new.share_id;
  elsif new.target_user_id is null and new.map_id is not null then
    select owner_id into new.target_user_id from public.maps where id = new.map_id;
  end if;
  return new;
end;
$$;

create or replace function public.block_map_owner(target_map uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.user_blocks (blocker_id, blocked_id)
  select auth.uid(), found.owner_id
  from (
    select m.owner_id from public.maps m where m.id = target_map and m.is_public
    union
    select s.owner_id from public.map_shares s where s.id = target_map and s.is_public
  ) as found
  where auth.uid() is not null and found.owner_id <> auth.uid()
  on conflict do nothing;
$$;

-- Editing a place or list that is already in a public version is checked like any public map.
create or replace function private.filter_public_child()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  content text;
  blocked boolean;
begin
  if tg_table_name = 'places' then
    content := concat_ws(' ', new.name, new.research_notes, new.personal_notes);
    blocked := private.is_objectionable(concat_ws(' ', new.name, new.research_notes)) and exists (
      select 1 from public.map_share_places sp join public.map_shares s on s.id = sp.share_id
      where sp.place_id = new.id and s.is_public
    );
  else
    content := concat_ws(' ', new.name, new.description);
    blocked := private.is_objectionable(new.name) and exists (
      select 1 from public.map_shares s
      join public.map_share_places sp on sp.share_id = s.id
      join public.places p on p.id = sp.place_id
      where p.list_id = new.id and s.is_public
    );
  end if;
  if blocked or (
    private.is_objectionable(content)
    and exists (select 1 from public.maps m where m.id = new.map_id and m.is_public)
  ) then
    raise exception 'This text has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
