-- Social discovery runs, candidates, mentions, and engagement on place_sources.
-- Phase A: AI-search records finds into these tables. Phase B: ScrapeCreators fills the same.
-- Credible-creator thresholds live in maps.plan_settings (jsonb); no column change.
-- Not applied to live until Ian approves.

create table if not exists public.discovery_runs (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  trigger text not null default 'manual' check (trigger in ('manual','scheduled','mcp')),
  area_query text not null check (char_length(area_query) between 1 and 160),
  area_lat double precision check (area_lat between -90 and 90),
  area_lng double precision check (area_lng between -180 and 180),
  radius_m integer check (radius_m between 100 and 50000),
  categories text[] not null default '{}'::text[],
  providers text[] not null default '{}'::text[],
  status text not null default 'queued'
    check (status in ('queued','running','awaiting_review','done','failed','cancelled')),
  max_candidates integer not null default 200 check (max_candidates between 1 and 1000),
  budget_usd numeric(8,2),
  spend_usd numeric(8,4) not null default 0,
  stats jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  check (jsonb_typeof(stats) = 'object')
);

create index if not exists discovery_runs_map_idx
  on public.discovery_runs (map_id, created_at desc);

create table if not exists public.discovery_candidates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.discovery_runs (id) on delete cascade,
  map_id uuid not null references public.maps (id) on delete cascade,
  google_place_id text,
  name text not null,
  address text,
  lat double precision,
  lng double precision,
  rating numeric(2,1),
  user_ratings_total integer,
  found_via text[] not null default '{}'::text[],
  mention_count integer not null default 0,
  match_confidence text check (match_confidence in ('high','medium','low')),
  status text not null default 'suggested'
    check (status in ('suggested','accepted','dismissed','duplicate','unmatched')),
  place_id uuid references public.places (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create unique index if not exists discovery_candidates_run_place_idx
  on public.discovery_candidates (run_id, google_place_id) where google_place_id is not null;
create index if not exists discovery_candidates_run_idx
  on public.discovery_candidates (run_id, status);

create table if not exists public.discovery_mentions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.discovery_runs (id) on delete cascade,
  candidate_id uuid references public.discovery_candidates (id) on delete cascade,
  map_id uuid not null references public.maps (id) on delete cascade,
  platform text not null check (platform in ('tiktok','instagram','youtube','google','blog','reddit')),
  provider text not null,
  url text not null check (url ~ '^https?://'),
  canonical_url text,
  external_id text,
  author_handle text,
  caption text check (caption is null or char_length(caption) <= 500),
  summary text check (summary is null or char_length(summary) between 1 and 240),
  posted_at timestamptz,
  location_tag text,
  views bigint check (views is null or views >= 0),
  likes bigint check (likes is null or likes >= 0),
  comments bigint check (comments is null or comments >= 0),
  shares bigint check (shares is null or shares >= 0),
  followers bigint check (followers is null or followers >= 0),
  creator_followers bigint check (creator_followers is null or creator_followers >= 0),
  metrics_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, canonical_url)
);

create index if not exists discovery_mentions_run_idx
  on public.discovery_mentions (run_id);
create index if not exists discovery_mentions_candidate_idx
  on public.discovery_mentions (candidate_id);

-- Engagement + creator reach on saved sources.
alter table public.place_sources
  add column if not exists views bigint check (views is null or views >= 0),
  add column if not exists likes bigint check (likes is null or likes >= 0),
  add column if not exists comments bigint check (comments is null or comments >= 0),
  add column if not exists shares bigint check (shares is null or shares >= 0),
  add column if not exists followers bigint check (followers is null or followers >= 0),
  add column if not exists creator_followers bigint check (creator_followers is null or creator_followers >= 0),
  add column if not exists metrics_provider text,
  add column if not exists metrics_checked_at timestamptz;

-- RLS: members read, editors write (same pattern as place_sources). No public read.
alter table public.discovery_runs enable row level security;
alter table public.discovery_candidates enable row level security;
alter table public.discovery_mentions enable row level security;

drop policy if exists discovery_runs_select_member on public.discovery_runs;
create policy discovery_runs_select_member on public.discovery_runs
  for select to authenticated
  using (public.user_has_map_access(map_id, false));

drop policy if exists discovery_runs_insert_editor on public.discovery_runs;
create policy discovery_runs_insert_editor on public.discovery_runs
  for insert to authenticated
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_runs_update_editor on public.discovery_runs;
create policy discovery_runs_update_editor on public.discovery_runs
  for update to authenticated
  using (public.user_has_map_access(map_id, true))
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_runs_delete_editor on public.discovery_runs;
create policy discovery_runs_delete_editor on public.discovery_runs
  for delete to authenticated
  using (public.user_has_map_access(map_id, true));

drop policy if exists discovery_candidates_select_member on public.discovery_candidates;
create policy discovery_candidates_select_member on public.discovery_candidates
  for select to authenticated
  using (public.user_has_map_access(map_id, false));

drop policy if exists discovery_candidates_insert_editor on public.discovery_candidates;
create policy discovery_candidates_insert_editor on public.discovery_candidates
  for insert to authenticated
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_candidates_update_editor on public.discovery_candidates;
create policy discovery_candidates_update_editor on public.discovery_candidates
  for update to authenticated
  using (public.user_has_map_access(map_id, true))
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_candidates_delete_editor on public.discovery_candidates;
create policy discovery_candidates_delete_editor on public.discovery_candidates
  for delete to authenticated
  using (public.user_has_map_access(map_id, true));

drop policy if exists discovery_mentions_select_member on public.discovery_mentions;
create policy discovery_mentions_select_member on public.discovery_mentions
  for select to authenticated
  using (public.user_has_map_access(map_id, false));

drop policy if exists discovery_mentions_insert_editor on public.discovery_mentions;
create policy discovery_mentions_insert_editor on public.discovery_mentions
  for insert to authenticated
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_mentions_update_editor on public.discovery_mentions;
create policy discovery_mentions_update_editor on public.discovery_mentions
  for update to authenticated
  using (public.user_has_map_access(map_id, true))
  with check (public.user_has_map_access(map_id, true));

drop policy if exists discovery_mentions_delete_editor on public.discovery_mentions;
create policy discovery_mentions_delete_editor on public.discovery_mentions
  for delete to authenticated
  using (public.user_has_map_access(map_id, true));
