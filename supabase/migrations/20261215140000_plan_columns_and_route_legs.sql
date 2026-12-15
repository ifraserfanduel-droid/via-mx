-- Plan phase 1. Extends the trip tables that already exist.
-- Bases live on trip_days. trip_bases is intentionally not created.
-- plan_proposals is phase 2 and is intentionally not created.

alter table public.maps
  add column if not exists plan_settings jsonb not null default '{}'::jsonb;

alter table public.maps drop constraint if exists plan_settings_object;
alter table public.maps
  add constraint plan_settings_object check (jsonb_typeof(plan_settings) = 'object');

alter table public.trip_days
  add column if not exists base_name text,
  add column if not exists base_place_id uuid references public.places (id) on delete set null,
  add column if not exists base_lat double precision,
  add column if not exists base_lng double precision,
  add column if not exists day_start time,
  add column if not exists day_end time;

alter table public.trip_days drop constraint if exists trip_days_base_lat_check;
alter table public.trip_days
  add constraint trip_days_base_lat_check check (base_lat is null or base_lat between -90 and 90);
alter table public.trip_days drop constraint if exists trip_days_base_lng_check;
alter table public.trip_days
  add constraint trip_days_base_lng_check check (base_lng is null or base_lng between -180 and 180);

alter table public.itinerary_stops
  add column if not exists locked boolean not null default false,
  add column if not exists duration_min smallint,
  add column if not exists slot text,
  add column if not exists planned_start time,
  add column if not exists travel_from_prev_min smallint,
  add column if not exists travel_mode text,
  add column if not exists source text not null default 'manual',
  add column if not exists hours_status text;

alter table public.itinerary_stops drop constraint if exists itinerary_stops_duration_min_check;
alter table public.itinerary_stops
  add constraint itinerary_stops_duration_min_check check (duration_min is null or duration_min between 5 and 720);
alter table public.itinerary_stops drop constraint if exists itinerary_stops_slot_check;
alter table public.itinerary_stops
  add constraint itinerary_stops_slot_check check (
    slot is null or slot in ('breakfast', 'coffee', 'morning', 'lunch', 'afternoon', 'dinner', 'evening')
  );
alter table public.itinerary_stops drop constraint if exists itinerary_stops_travel_mode_check;
alter table public.itinerary_stops
  add constraint itinerary_stops_travel_mode_check check (
    travel_mode is null or travel_mode in ('walking', 'driving', 'transit', 'cycling')
  );
alter table public.itinerary_stops drop constraint if exists itinerary_stops_source_check;
alter table public.itinerary_stops
  add constraint itinerary_stops_source_check check (source in ('manual', 'generated', 'swapped', 'mcp'));
alter table public.itinerary_stops drop constraint if exists itinerary_stops_hours_status_check;
alter table public.itinerary_stops
  add constraint itinerary_stops_hours_status_check check (
    hours_status is null or hours_status in ('open', 'closed', 'unknown')
  );

alter table public.places
  add column if not exists opening_periods jsonb,
  add column if not exists hours_fetched_at timestamptz;

create table if not exists public.route_legs (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  origin_key text not null,
  dest_key text not null,
  travel_mode text not null check (travel_mode in ('walking', 'driving', 'transit', 'cycling')),
  duration_s integer not null check (duration_s >= 0),
  distance_m integer not null check (distance_m >= 0),
  polyline text,
  source text not null default 'google' check (source in ('google', 'estimate')),
  fetched_at timestamptz not null default now(),
  unique (map_id, origin_key, dest_key, travel_mode)
);

create index if not exists route_legs_map_idx on public.route_legs (map_id);

alter table public.route_legs enable row level security;

drop policy if exists route_legs_select_member on public.route_legs;
create policy route_legs_select_member on public.route_legs
for select to authenticated
using (public.user_has_map_access(map_id, false));

revoke all on public.route_legs from anon, authenticated;
grant select on public.route_legs to authenticated;
-- Inserts and updates are made with the service role after an editor check.
-- The browser cannot write travel times through the Data API.
