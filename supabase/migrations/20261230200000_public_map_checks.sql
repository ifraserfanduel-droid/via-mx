-- A map can't be made public while one of its shared versions is hidden by moderation, and the
-- word check covers addresses and tags, which visitors can also read.

create function private.place_labels(address text, tags text[])
returns text
language sql
immutable
set search_path = ''
as $$
  select concat_ws(' ', address, translate(array_to_string(tags, ' '), '-_', '  '));
$$;

revoke all on function private.place_labels(text, text[]) from public, anon, authenticated;

create or replace function public.save_map_share(
  target_map uuid,
  target_share uuid,
  share_title text,
  place_ids uuid[],
  make_public boolean,
  with_notes boolean,
  show_in_discover boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  saved uuid;
  base text;
begin
  if uid is null or not exists (select 1 from public.maps m where m.id = target_map and m.owner_id = uid) then
    raise exception 'Only the owner can share this map.' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(cardinality(place_ids), 0) = 0 then
    raise exception 'Choose at least one place to share.' using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from unnest(place_ids) as chosen (id)
    where not exists (select 1 from public.places p where p.id = chosen.id and p.map_id = target_map)
  ) then
    raise exception 'Some of these places are no longer on this map.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.map_shares s where s.map_id = target_map and s.moderation_hidden) then
    raise exception 'Sharing from this map is paused while a report is reviewed.' using errcode = 'insufficient_privilege';
  end if;
  if private.is_objectionable(concat_ws(' ', share_title, (select m.destination from public.maps m where m.id = target_map))) or exists (
    select 1 from public.places p
    join public.lists l on l.id = p.list_id
    where p.id = any (place_ids)
      and private.is_objectionable(concat_ws(' ', p.name, l.name, private.place_labels(p.address, p.tags), case when with_notes then p.research_notes end))
  ) then
    raise exception 'This map has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;

  if target_share is null then
    if (select count(*) from public.map_shares s where s.map_id = target_map) >= 20 then
      raise exception 'A map can have up to 20 shared versions.' using errcode = 'check_violation';
    end if;
    base := btrim(regexp_replace(lower(share_title), '[^a-z0-9]+', '-', 'g'), '-');
    insert into public.map_shares (map_id, owner_id, title, slug, is_public, include_notes, in_discover)
    values (
      target_map, uid, btrim(share_title),
      concat_ws('-', nullif(left(base, 50), ''), left(replace(gen_random_uuid()::text, '-', ''), 10)),
      make_public, with_notes, show_in_discover
    )
    returning id into saved;
  else
    update public.map_shares s
    set title = btrim(share_title), is_public = make_public, include_notes = with_notes, in_discover = show_in_discover, updated_at = now()
    where s.id = target_share and s.map_id = target_map and s.owner_id = uid
    returning s.id into saved;
    if saved is null then
      raise exception 'This shared version was not found.' using errcode = 'no_data_found';
    end if;
    delete from public.map_share_places sp where sp.share_id = saved and sp.place_id <> all (place_ids);
  end if;

  insert into public.map_share_places (share_id, place_id)
  select distinct saved, chosen.id from unnest(place_ids) as chosen (id)
  on conflict do nothing;
  return saved;
end;
$$;

create or replace function private.filter_public_child()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  content text;
  blocked boolean;
begin
  if tg_table_name = 'places' then
    content := concat_ws(' ', new.name, private.place_labels(new.address, new.tags), new.research_notes, new.personal_notes);
    blocked := private.is_objectionable(concat_ws(' ', new.name, private.place_labels(new.address, new.tags), new.research_notes, (select l.name from public.lists l where l.id = new.list_id))) and exists (
      select 1 from public.map_share_places sp join public.map_shares s on s.id = sp.share_id
      where sp.place_id = new.id and s.is_public
    );
  else
    content := concat_ws(' ', new.name, new.description);
    blocked := private.is_objectionable(new.name) and exists (
      select 1 from public.map_shares s
      join public.map_share_places sp on sp.share_id = s.id
      join public.places p on p.id = sp.place_id
      where p.list_id = new.id and s.is_public
    );
  end if;
  if blocked or (
    private.is_objectionable(content)
    and exists (select 1 from public.maps m where m.id = new.map_id and m.is_public)
  ) then
    raise exception 'This text has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function private.filter_public_map()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  newly_public boolean := new.is_public;
begin
  if tg_op = 'UPDATE' then
    newly_public := new.is_public and not old.is_public;
  end if;
  if newly_public and exists (
    select 1 from public.map_shares s where s.map_id = new.id and s.moderation_hidden
  ) then
    raise exception 'Sharing from this map is paused while a report is reviewed.' using errcode = 'insufficient_privilege';
  end if;
  if private.is_objectionable(new.destination) and exists (
    select 1 from public.map_shares s where s.map_id = new.id and s.is_public
  ) then
    raise exception 'This map has words that are not allowed on public maps.' using errcode = 'check_violation';
  end if;
  if new.is_public and (
    private.is_objectionable(concat_ws(' ', new.title, new.destination, new.description))
    or exists (
      select 1 from public.places p
      where p.map_id = new.id
        and private.is_objectionable(concat_ws(' ', p.name, private.place_labels(p.address, p.tags), p.research_notes, p.personal_notes))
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
