-- Reporting, blocking, moderator takedown and a basic word filter for public content.

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  map_id uuid references public.maps (id) on delete set null,
  reason text not null check (reason in ('abusive', 'spam', 'other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index content_reports_open_idx on public.content_reports (created_at) where status = 'open';

alter table public.content_reports enable row level security;
alter table public.user_blocks enable row level security;

create policy content_reports_insert_own on public.content_reports
for insert to authenticated
with check (reporter_id = (select auth.uid()) and status = 'open');

create policy content_reports_select_own on public.content_reports
for select to authenticated
using (reporter_id = (select auth.uid()));

create policy user_blocks_own on public.user_blocks
for all to authenticated
using (blocker_id = (select auth.uid()))
with check (blocker_id = (select auth.uid()));

-- A report about a map is also a report about its owner.
create or replace function private.set_report_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_user_id is null and new.map_id is not null then
    select owner_id into new.target_user_id from public.maps where id = new.map_id;
  end if;
  return new;
end;
$$;

revoke all on function private.set_report_target() from public, anon, authenticated;

create trigger content_reports_target
before insert on public.content_reports
for each row execute function private.set_report_target();

-- Discover does not expose owner ids, so blocking from a card goes through here.
create or replace function public.block_map_owner(target_map uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.user_blocks (blocker_id, blocked_id)
  select auth.uid(), m.owner_id
  from public.maps m
  where m.id = target_map
    and m.is_public
    and auth.uid() is not null
    and m.owner_id <> auth.uid()
  on conflict do nothing;
$$;

revoke all on function public.block_map_owner(uuid) from public, anon;
grant execute on function public.block_map_owner(uuid) to authenticated;

-- Moderator takedown: a hidden map cannot be made public again by its owner.
alter table public.maps add column moderation_hidden boolean not null default false;

-- Deliberately not security definer: current_user must be the caller.
create or replace function public.guard_moderation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.moderation_hidden := false;
    else
      new.moderation_hidden := old.moderation_hidden;
    end if;
  end if;
  if new.moderation_hidden then
    new.is_public := false;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_moderation() from public;

create trigger maps_moderation_guard
before insert or update on public.maps
for each row execute function public.guard_moderation();

-- Word filter. Add or remove terms in the SQL editor; see docs/moderation.md.
create table private.blocked_terms (term text primary key check (term ~ '^[a-z]+$'));

insert into private.blocked_terms (term) values
  ('asshole'), ('bitch'), ('blowjob'), ('chink'), ('cunt'), ('faggot'), ('fuck'),
  ('fucker'), ('fucking'), ('kike'), ('motherfucker'), ('nigga'), ('nigger'),
  ('porn'), ('rape'), ('rapist'), ('retard'), ('slut'), ('spic'), ('tranny'), ('whore');

create or replace function private.is_objectionable(value text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.blocked_terms b
    where lower(coalesce(value, '')) ~ ('\y' || b.term || 's?\y')
  );
$$;

revoke all on function private.is_objectionable(text) from public, anon, authenticated;

create or replace function private.filter_public_map()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_public and (
    private.is_objectionable(concat_ws(' ', new.title, new.destination, new.description))
    or exists (
      select 1 from public.places p
      where p.map_id = new.id
        and private.is_objectionable(concat_ws(' ', p.name, p.research_notes, p.personal_notes))
    )
    or exists (
      select 1 from public.lists l
      where l.map_id = new.id and private.is_objectionable(concat_ws(' ', l.name, l.description))
    )
  ) then
    raise exception 'This map has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger maps_public_filter
before insert or update on public.maps
for each row execute function private.filter_public_map();

create or replace function private.filter_public_child()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  content text;
begin
  if tg_table_name = 'places' then
    content := concat_ws(' ', new.name, new.research_notes, new.personal_notes);
  else
    content := concat_ws(' ', new.name, new.description);
  end if;
  if private.is_objectionable(content)
    and exists (select 1 from public.maps m where m.id = new.map_id and m.is_public) then
    raise exception 'This text has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger places_public_filter
before insert or update on public.places
for each row execute function private.filter_public_child();

create trigger lists_public_filter
before insert or update on public.lists
for each row execute function private.filter_public_child();

-- Names are replaced rather than rejected so that sign-up never fails.
create or replace function private.filter_display_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_objectionable(new.display_name) then
    new.display_name := 'Traveler';
  end if;
  return new;
end;
$$;

create trigger profiles_name_filter
before insert or update on public.profiles
for each row execute function private.filter_display_name();

create trigger map_members_name_filter
before insert or update on public.map_members
for each row execute function private.filter_display_name();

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
    and not exists (
      select 1 from public.user_blocks b
      where b.blocker_id = auth.uid() and b.blocked_id = m.owner_id
    )
    and (
      city is null
      or length(btrim(city)) = 0
      or position(lower(btrim(city)) in lower(coalesce(m.destination, ''))) > 0
      or position(lower(btrim(city)) in lower(m.title)) > 0
    )
  order by m.created_at desc
  limit 80;
$$;
