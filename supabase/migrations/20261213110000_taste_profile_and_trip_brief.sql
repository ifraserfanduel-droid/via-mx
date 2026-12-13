-- Taste profile on the traveler, trip brief on each map, and a Discover index.
-- public.maps already has maps_select (owner or is_public) for anon and
-- authenticated, so Discover does not add another map policy.
-- Creator names come from discover_maps, which returns only public fields.
-- That keeps taste_profile readable by the owner alone.

alter table public.profiles
  add column home_city text,
  add column taste_profile jsonb not null default '{}'::jsonb,
  add column onboarding_completed boolean not null default false;

alter table public.profiles
  add constraint taste_profile_object check (jsonb_typeof(taste_profile) = 'object');

alter table public.maps
  add column trip_brief jsonb not null default '{}'::jsonb;

alter table public.maps
  add constraint trip_brief_object check (jsonb_typeof(trip_brief) = 'object');

create index maps_public_created_idx on public.maps (is_public, created_at desc);

create or replace function public.discover_maps(city text default null)
returns table (
  id uuid,
  title text,
  slug text,
  destination text,
  cover_emoji text,
  creator_name text,
  place_count bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    m.title,
    m.slug,
    m.destination,
    m.cover_emoji,
    p.display_name,
    (
      select count(*)
      from public.places pl
      where pl.map_id = m.id
        and (m.share_scope = 'all' or pl.visited)
    ),
    m.created_at
  from public.maps m
  join public.profiles p on p.id = m.owner_id
  where m.is_public
    and (
      city is null
      or length(btrim(city)) = 0
      or position(lower(btrim(city)) in lower(coalesce(m.destination, ''))) > 0
      or position(lower(btrim(city)) in lower(m.title)) > 0
    )
  order by m.created_at desc
  limit 80;
$$;

revoke all on function public.discover_maps(text) from public;
grant execute on function public.discover_maps(text) to anon, authenticated, service_role;
