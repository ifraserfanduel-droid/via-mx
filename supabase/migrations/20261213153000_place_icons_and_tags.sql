-- Per-place pin icon, structured tags, and a 1–4 price level.
-- tags already exists as text[]. price_level already exists as text
-- (Google enums such as PRICE_LEVEL_MODERATE). This converts that column
-- to smallint when it is still text, and leaves a smallint column alone.

alter table public.places
  add column if not exists icon text;

alter table public.places
  add column if not exists tags text[] not null default '{}'::text[];

update public.places
set tags = '{}'::text[]
where tags is null;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'places'
      and column_name = 'price_level'
      and data_type = 'text'
  ) then
    alter table public.places
      alter column price_level type smallint
      using (
        case lower(btrim(price_level))
          when 'price_level_inexpensive' then 1
          when '$' then 1
          when '£' then 1
          when '1' then 1
          when 'price_level_moderate' then 2
          when '$$' then 2
          when '££' then 2
          when '2' then 2
          when 'price_level_expensive' then 3
          when '$$$' then 3
          when '£££' then 3
          when '3' then 3
          when 'price_level_very_expensive' then 4
          when '$$$$' then 4
          when '££££' then 4
          when '4' then 4
          else null
        end
      );
  elsif not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'places'
      and column_name = 'price_level'
  ) then
    alter table public.places add column price_level smallint;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'places_price_level_check'
  ) then
    alter table public.places
      add constraint places_price_level_check
      check (price_level is null or price_level between 1 and 4);
  end if;
end
$$;

create index if not exists places_tags_gin_idx on public.places using gin (tags);
