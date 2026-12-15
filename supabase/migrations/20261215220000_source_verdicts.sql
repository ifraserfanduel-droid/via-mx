-- Review verdicts: one row per check; newest per source is current.
-- Append-only: corrections are new rows. Not applied to live until Ian approves.

create table if not exists public.source_verdicts (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  source_id uuid not null references public.place_sources (id) on delete cascade,

  sentiment text not null check (sentiment in ('positive','mixed','neutral','negative')),
  summary text not null check (char_length(summary) between 1 and 240),
  highlights text[] not null default '{}'::text[]
    check (cardinality(highlights) <= 5),
  warnings text[] not null default '{}'::text[]
    check (cardinality(warnings) <= 5),
  confidence text not null check (confidence in ('high','medium','low')),

  evidence text[] not null default '{}'::text[]
    check (evidence <@ array['caption','transcript','article_text','google_reviews',
                             'saved_snippet','pasted_text','none']::text[]),
  status text not null default 'reviewed'
    check (status in ('reviewed','unreadable')),

  google_rating numeric(2,1) check (google_rating between 1 and 5),
  google_review_count integer check (google_review_count >= 0),

  checked_at timestamptz not null default now(),
  checked_by uuid references auth.users (id) on delete set null,
  checked_via text not null default 'mcp' check (checked_via in ('mcp','app')),
  ai_client_name text,
  created_at timestamptz not null default now()
);

create index if not exists source_verdicts_source_idx
  on public.source_verdicts (source_id, checked_at desc);
create index if not exists source_verdicts_place_idx
  on public.source_verdicts (place_id, checked_at desc);
create index if not exists source_verdicts_map_idx
  on public.source_verdicts (map_id, checked_at desc);

create or replace function public.source_verdicts_match_source()
returns trigger
language plpgsql
set search_path = public
as $$
declare s record;
begin
  select map_id, place_id into s from public.place_sources where id = new.source_id;
  if s is null then
    raise exception 'source % not found', new.source_id;
  end if;
  new.map_id := s.map_id;
  new.place_id := s.place_id;
  return new;
end;
$$;

drop trigger if exists source_verdicts_match_source on public.source_verdicts;
create trigger source_verdicts_match_source
  before insert or update on public.source_verdicts
  for each row execute function public.source_verdicts_match_source();

revoke all on function public.source_verdicts_match_source() from public, anon, authenticated;
grant execute on function public.source_verdicts_match_source() to authenticated;

alter table public.source_verdicts enable row level security;

drop policy if exists source_verdicts_select_member on public.source_verdicts;
create policy source_verdicts_select_member on public.source_verdicts
  for select to authenticated
  using (public.user_has_map_access(map_id, false));

drop policy if exists source_verdicts_insert_editor on public.source_verdicts;
create policy source_verdicts_insert_editor on public.source_verdicts
  for insert to authenticated
  with check (public.user_has_map_access(map_id, true));

drop policy if exists source_verdicts_delete_editor on public.source_verdicts;
create policy source_verdicts_delete_editor on public.source_verdicts
  for delete to authenticated
  using (public.user_has_map_access(map_id, true));
-- No update policy: verdicts are append-only.

create or replace view public.source_verdicts_current
  with (security_invoker = true) as
select distinct on (source_id) *
from public.source_verdicts
order by source_id, checked_at desc;

grant select on public.source_verdicts_current to authenticated;
