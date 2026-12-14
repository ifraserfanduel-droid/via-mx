alter table public.places
  add column if not exists composition jsonb;

alter table public.maps
  add column if not exists country_code text;

comment on column public.places.composition is
  'Pin pie: {slices:[{key,weight}], source: default|ai|user, note?: text}. Weights are eighths summing to 8, at most 3 slices. Null means derive a single emoji as before.';

comment on column public.maps.country_code is
  'ISO 3166-1 alpha-2. Cuisine flags are hidden when this matches the cuisine. Null falls back to the map centre.';
