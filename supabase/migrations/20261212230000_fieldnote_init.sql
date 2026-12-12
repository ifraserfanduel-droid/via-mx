-- Fieldnote: maps, lists, places, trip days, and hashed MCP API keys.
-- Row level security keeps private maps private. Public /m/[slug] reads use
-- the anon key and the policies below.

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(split_part(new.email, '@', 1), ''), 'Traveler')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;
grant execute on function public.set_updated_at() to authenticated;

create or replace function public.protect_api_key()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.owner_id is distinct from old.owner_id
     or new.key_hash is distinct from old.key_hash
     or new.key_prefix is distinct from old.key_prefix
     or new.created_at is distinct from old.created_at
  then
    raise exception 'API key credentials cannot be changed';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_api_key() from public;
grant execute on function public.protect_api_key() to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Traveler',
  created_at timestamptz not null default now()
);

create table public.maps (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null check (kind in ('trip', 'hometown')),
  destination text,
  description text,
  start_date date,
  end_date date,
  cover_emoji text not null default '🗺️',
  is_public boolean not null default false,
  share_scope text not null default 'all' check (share_scope in ('all', 'visited')),
  center_lat double precision not null default 0 check (center_lat between -90 and 90),
  center_lng double precision not null default 0 check (center_lng between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.lists (
  id uuid primary key,
  map_id uuid not null references public.maps (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null,
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.places (
  id uuid primary key,
  map_id uuid not null references public.maps (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  google_place_id text,
  name text not null,
  address text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  rating numeric,
  user_ratings_total integer,
  price_level text,
  weekday_hours text[] not null default '{}',
  open_now boolean,
  website text,
  phone text,
  google_maps_url text,
  research_notes text,
  personal_notes text,
  tags text[] not null default '{}',
  visited boolean not null default false,
  visited_on date,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trip_days (
  id uuid primary key,
  map_id uuid not null references public.maps (id) on delete cascade,
  day_number integer not null check (day_number between 1 and 60),
  day_date date,
  title text,
  notes text,
  unique (map_id, day_number)
);

create table public.itinerary_stops (
  id uuid primary key,
  day_id uuid not null references public.trip_days (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  sort_order integer not null default 0,
  time_label text,
  notes text
);

create table public.api_keys (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  key_prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index maps_owner_idx on public.maps (owner_id);
create index maps_public_idx on public.maps (is_public) where is_public;
create index lists_map_idx on public.lists (map_id);
create index places_map_idx on public.places (map_id);
create index places_list_idx on public.places (list_id);
create index places_visited_idx on public.places (map_id, visited);
create index trip_days_map_idx on public.trip_days (map_id);
create index itinerary_stops_day_idx on public.itinerary_stops (day_id, sort_order);
create index itinerary_stops_place_idx on public.itinerary_stops (place_id);
create index api_keys_owner_idx on public.api_keys (owner_id);

create trigger maps_set_updated_at
before update on public.maps
for each row execute function public.set_updated_at();

create trigger places_set_updated_at
before update on public.places
for each row execute function public.set_updated_at();

create trigger api_keys_protect
before update on public.api_keys
for each row execute function public.protect_api_key();

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

alter table public.profiles enable row level security;
alter table public.maps enable row level security;
alter table public.lists enable row level security;
alter table public.places enable row level security;
alter table public.trip_days enable row level security;
alter table public.itinerary_stops enable row level security;
alter table public.api_keys enable row level security;

create policy profiles_select_own on public.profiles
for select to authenticated
using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy maps_select on public.maps
for select to anon, authenticated
using (owner_id = (select auth.uid()) or is_public);

create policy maps_insert on public.maps
for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy maps_update on public.maps
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy maps_delete on public.maps
for delete to authenticated
using (owner_id = (select auth.uid()));

create policy lists_select on public.lists
for select to anon, authenticated
using (
  exists (
    select 1
    from public.maps m
    where m.id = lists.map_id
      and (
        m.owner_id = (select auth.uid())
        or (
          m.is_public
          and (
            m.share_scope = 'all'
            or exists (
              select 1
              from public.places p
              where p.list_id = lists.id
                and p.visited
            )
          )
        )
      )
  )
);

create policy lists_insert on public.lists
for insert to authenticated
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
);

create policy lists_update on public.lists
for update to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = lists.map_id and m.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
);

create policy lists_delete on public.lists
for delete to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = lists.map_id and m.owner_id = (select auth.uid())
  )
);

create policy places_select on public.places
for select to anon, authenticated
using (
  exists (
    select 1
    from public.maps m
    where m.id = places.map_id
      and (
        m.owner_id = (select auth.uid())
        or (
          m.is_public
          and (m.share_scope = 'all' or places.visited)
        )
      )
  )
);

create policy places_insert on public.places
for insert to authenticated
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
  and exists (
    select 1 from public.lists l
    where l.id = list_id and l.map_id = map_id
  )
);

create policy places_update on public.places
for update to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = places.map_id and m.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
  and exists (
    select 1 from public.lists l
    where l.id = list_id and l.map_id = map_id
  )
);

create policy places_delete on public.places
for delete to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = places.map_id and m.owner_id = (select auth.uid())
  )
);

create policy trip_days_select on public.trip_days
for select to anon, authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = trip_days.map_id
      and (m.owner_id = (select auth.uid()) or m.is_public)
  )
);

create policy trip_days_insert on public.trip_days
for insert to authenticated
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
);

create policy trip_days_update on public.trip_days
for update to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = trip_days.map_id and m.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.maps m
    where m.id = map_id and m.owner_id = (select auth.uid())
  )
);

create policy trip_days_delete on public.trip_days
for delete to authenticated
using (
  exists (
    select 1 from public.maps m
    where m.id = trip_days.map_id and m.owner_id = (select auth.uid())
  )
);

create policy stops_select on public.itinerary_stops
for select to anon, authenticated
using (
  exists (
    select 1
    from public.trip_days d
    join public.maps m on m.id = d.map_id
    join public.places p on p.id = itinerary_stops.place_id
    where d.id = itinerary_stops.day_id
      and (
        m.owner_id = (select auth.uid())
        or (m.is_public and (m.share_scope = 'all' or p.visited))
      )
  )
);

create policy stops_insert on public.itinerary_stops
for insert to authenticated
with check (
  exists (
    select 1
    from public.trip_days d
    join public.maps m on m.id = d.map_id
    join public.places p on p.id = place_id
    where d.id = day_id
      and m.owner_id = (select auth.uid())
      and p.map_id = m.id
  )
);

create policy stops_update on public.itinerary_stops
for update to authenticated
using (
  exists (
    select 1
    from public.trip_days d
    join public.maps m on m.id = d.map_id
    where d.id = itinerary_stops.day_id
      and m.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.trip_days d
    join public.maps m on m.id = d.map_id
    join public.places p on p.id = place_id
    where d.id = day_id
      and m.owner_id = (select auth.uid())
      and p.map_id = m.id
  )
);

create policy stops_delete on public.itinerary_stops
for delete to authenticated
using (
  exists (
    select 1
    from public.trip_days d
    join public.maps m on m.id = d.map_id
    where d.id = itinerary_stops.day_id
      and m.owner_id = (select auth.uid())
  )
);

create policy api_keys_select on public.api_keys
for select to authenticated
using (owner_id = (select auth.uid()));

create policy api_keys_insert on public.api_keys
for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy api_keys_update on public.api_keys
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy api_keys_delete on public.api_keys
for delete to authenticated
using (owner_id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
revoke all on public.maps from anon, authenticated;
revoke all on public.lists from anon, authenticated;
revoke all on public.places from anon, authenticated;
revoke all on public.trip_days from anon, authenticated;
revoke all on public.itinerary_stops from anon, authenticated;
revoke all on public.api_keys from anon, authenticated;

grant select, update on public.profiles to authenticated;

grant select on public.maps, public.lists, public.places, public.trip_days, public.itinerary_stops to anon;
grant select, insert, update, delete on public.maps, public.lists, public.places, public.trip_days, public.itinerary_stops to authenticated;

grant select, insert, update, delete on public.api_keys to authenticated;
