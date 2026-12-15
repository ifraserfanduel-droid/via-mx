-- Sources phase 1. Existing research_notes and personal_notes stay in place
-- so this migration can be rolled back without losing the text.

create table if not exists public.place_sources (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  source_type text not null check (source_type in (
    'google', 'x', 'reddit', 'instagram', 'tiktok', 'youtube', 'blog', 'friend', 'ai_client'
  )),
  url text check (url is null or url ~ '^https?://'),
  canonical_url text,
  external_id text,
  author_name text,
  author_handle text,
  title text,
  snippet text check (snippet is null or char_length(snippet) <= 280),
  published_at timestamptz,
  captured_at timestamptz not null default now(),
  added_by uuid references auth.users (id) on delete set null,
  added_via text not null default 'app' check (added_via in ('app', 'paste_link', 'mcp', 'discovery', 'import')),
  ai_client_name text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(metadata) = 'object')
);

create table if not exists public.place_notes (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  kind text not null default 'personal' check (kind in ('research', 'personal')),
  body text not null check (char_length(body) between 1 and 2000),
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.note_sources (
  note_id uuid not null references public.place_notes (id) on delete cascade,
  source_id uuid not null references public.place_sources (id) on delete cascade,
  primary key (note_id, source_id)
);

create index if not exists place_sources_place_idx on public.place_sources (place_id, captured_at desc);
create unique index if not exists place_sources_unique_url_idx
  on public.place_sources (place_id, canonical_url) where canonical_url is not null;
create index if not exists place_notes_place_idx on public.place_notes (place_id, created_at);

create or replace function public.place_sources_map_matches()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.places p
    where p.id = new.place_id and p.map_id = new.map_id
  ) then
    raise exception 'place_sources.map_id must match the place map';
  end if;
  return new;
end;
$$;

drop trigger if exists place_sources_map_matches on public.place_sources;
create trigger place_sources_map_matches
before insert or update on public.place_sources
for each row execute function public.place_sources_map_matches();

revoke all on function public.place_sources_map_matches() from public, anon, authenticated;
grant execute on function public.place_sources_map_matches() to authenticated;

alter table public.place_sources enable row level security;
alter table public.place_notes enable row level security;
alter table public.note_sources enable row level security;

drop policy if exists place_sources_select_member on public.place_sources;
create policy place_sources_select_member on public.place_sources
for select to authenticated
using (public.user_has_map_access(map_id, false));

drop policy if exists place_sources_insert_editor on public.place_sources;
create policy place_sources_insert_editor on public.place_sources
for insert to authenticated
with check (public.user_has_map_access(map_id, true));

drop policy if exists place_sources_update_editor on public.place_sources;
create policy place_sources_update_editor on public.place_sources
for update to authenticated
using (public.user_has_map_access(map_id, true))
with check (public.user_has_map_access(map_id, true));

drop policy if exists place_sources_delete_editor on public.place_sources;
create policy place_sources_delete_editor on public.place_sources
for delete to authenticated
using (public.user_has_map_access(map_id, true));

drop policy if exists place_sources_select_public on public.place_sources;
create policy place_sources_select_public on public.place_sources
for select to anon
using (
  exists (
    select 1
    from public.maps m
    join public.places p on p.id = place_sources.place_id and p.map_id = m.id
    where m.id = place_sources.map_id
      and m.is_public
      and (m.share_scope = 'all' or p.visited)
  )
);

drop policy if exists place_notes_select_member on public.place_notes;
create policy place_notes_select_member on public.place_notes
for select to authenticated
using (
  exists (
    select 1 from public.places p
    where p.id = place_notes.place_id
      and public.user_has_map_access(p.map_id, false)
  )
);

drop policy if exists place_notes_insert_editor on public.place_notes;
create policy place_notes_insert_editor on public.place_notes
for insert to authenticated
with check (
  exists (
    select 1 from public.places p
    where p.id = place_notes.place_id
      and public.user_has_map_access(p.map_id, true)
  )
);

drop policy if exists place_notes_update_editor on public.place_notes;
create policy place_notes_update_editor on public.place_notes
for update to authenticated
using (
  exists (
    select 1 from public.places p
    where p.id = place_notes.place_id
      and public.user_has_map_access(p.map_id, true)
  )
)
with check (
  exists (
    select 1 from public.places p
    where p.id = place_notes.place_id
      and public.user_has_map_access(p.map_id, true)
  )
);

drop policy if exists place_notes_delete_editor on public.place_notes;
create policy place_notes_delete_editor on public.place_notes
for delete to authenticated
using (
  exists (
    select 1 from public.places p
    where p.id = place_notes.place_id
      and public.user_has_map_access(p.map_id, true)
  )
);

drop policy if exists place_notes_select_public on public.place_notes;
create policy place_notes_select_public on public.place_notes
for select to anon
using (
  exists (
    select 1
    from public.places p
    join public.maps m on m.id = p.map_id
    where p.id = place_notes.place_id
      and m.is_public
      and (m.share_scope = 'all' or p.visited)
  )
);

drop policy if exists note_sources_select_member on public.note_sources;
create policy note_sources_select_member on public.note_sources
for select to authenticated
using (
  exists (
    select 1
    from public.place_notes n
    join public.places p on p.id = n.place_id
    where n.id = note_sources.note_id
      and public.user_has_map_access(p.map_id, false)
  )
);

drop policy if exists note_sources_write_editor on public.note_sources;
create policy note_sources_write_editor on public.note_sources
for all to authenticated
using (
  exists (
    select 1
    from public.place_notes n
    join public.places p on p.id = n.place_id
    where n.id = note_sources.note_id
      and public.user_has_map_access(p.map_id, true)
  )
)
with check (
  exists (
    select 1
    from public.place_notes n
    join public.places p on p.id = n.place_id
    where n.id = note_sources.note_id
      and public.user_has_map_access(p.map_id, true)
  )
);

drop policy if exists note_sources_select_public on public.note_sources;
create policy note_sources_select_public on public.note_sources
for select to anon
using (
  exists (
    select 1
    from public.place_notes n
    join public.places p on p.id = n.place_id
    join public.maps m on m.id = p.map_id
    where n.id = note_sources.note_id
      and m.is_public
      and (m.share_scope = 'all' or p.visited)
  )
);

revoke all on public.place_sources, public.place_notes, public.note_sources from anon, authenticated;
grant select on public.place_sources, public.place_notes, public.note_sources to anon;
grant select, insert, update, delete on public.place_sources, public.place_notes, public.note_sources to authenticated;

insert into public.place_notes (place_id, kind, body, created_at, updated_at)
select p.id, 'research', left(btrim(p.research_notes), 2000), p.updated_at, p.updated_at
from public.places p
where p.research_notes is not null
  and btrim(p.research_notes) <> ''
  and not exists (
    select 1 from public.place_notes n
    where n.place_id = p.id and n.kind = 'research' and n.body = left(btrim(p.research_notes), 2000)
  );

insert into public.place_notes (place_id, kind, body, created_at, updated_at)
select p.id, 'personal', left(btrim(p.personal_notes), 2000), p.updated_at, p.updated_at
from public.places p
where p.personal_notes is not null
  and btrim(p.personal_notes) <> ''
  and not exists (
    select 1 from public.place_notes n
    where n.place_id = p.id and n.kind = 'personal' and n.body = left(btrim(p.personal_notes), 2000)
  );

insert into public.place_sources (map_id, place_id, source_type, url, title, added_via, metadata)
select
  p.map_id,
  p.id,
  'google',
  coalesce(
    case when p.google_maps_url ~ '^https?://' then p.google_maps_url else null end,
    'https://www.google.com/maps/search/?api=1&query=' || p.google_place_id
  ),
  left(p.name, 180),
  'import',
  jsonb_build_object('google_place_id', p.google_place_id, 'backfill', true)
from public.places p
where p.google_place_id is not null
  and p.google_place_id not like 'demo:%'
  and not exists (
    select 1 from public.place_sources s
    where s.place_id = p.id and s.source_type = 'google'
  );
