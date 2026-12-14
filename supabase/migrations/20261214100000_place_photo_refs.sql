-- Cached Places API (New) photo resource names and author attributions.
-- Null means photos have not been fetched. An empty array means the place has none.

alter table public.places
  add column if not exists photo_refs jsonb;
