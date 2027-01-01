-- Notes people write for themselves stay theirs once anyone else can see the map.
--
-- A map only its owner can see keeps the note on the place, as before. As soon as the map is
-- public or has someone else on it, each person's note lives here instead. The column is left
-- empty then, because every app version reads whole place rows.

create table public.my_place_notes (
  place_id uuid not null references public.places (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  shared boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (place_id, user_id)
);
create index my_place_notes_user_idx on public.my_place_notes (user_id);
alter table public.my_place_notes enable row level security;
revoke all on public.my_place_notes from anon, authenticated;
grant select on public.my_place_notes to authenticated;
grant all on public.my_place_notes to service_role;

create function private.others_can_see(p_map_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.maps m where m.id = p_map_id and (
      m.is_public or exists (select 1 from public.map_members mm where mm.map_id = m.id and mm.user_id <> m.owner_id)
    )
  );
$$;

-- A note is shown to others only while its writer is still on that map.
create function private.note_is_shown(p_place_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.places p join public.maps m on m.id = p.map_id
    where p.id = p_place_id and public.user_has_map_access(m.id, false) and (
      m.owner_id = p_user_id
      or exists (select 1 from public.map_members mm where mm.map_id = m.id and mm.user_id = p_user_id)
    )
  );
$$;

create function private.join_notes(p_old text, p_new text)
returns text language sql immutable set search_path = '' as $$
  select left(case
    when nullif(btrim(p_old), '') is null or strpos(p_new, p_old) > 0 then p_new
    when nullif(btrim(p_new), '') is null or strpos(p_old, p_new) > 0 then p_old
    else p_old || E'\n' || p_new
  end, 4000);
$$;
revoke all on function private.others_can_see(uuid), private.note_is_shown(uuid, uuid), private.join_notes(text, text) from public, anon;
grant execute on function private.note_is_shown(uuid, uuid) to authenticated;

create policy my_place_notes_select on public.my_place_notes for select to authenticated
using (user_id = (select auth.uid()) or (shared and private.note_is_shown(place_id, user_id)));

-- Catches notes written onto the place by app versions that don't know about this table.
-- They show an empty box for a note kept here, so new text is added to it, never swapped for it.
create function private.keep_notes_private()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  writer uuid := coalesce(auth.uid(), new.added_by);
  kept text;
begin
  if nullif(btrim(new.personal_notes), '') is null then return new; end if;
  if writer is null then select m.owner_id into writer from public.maps m where m.id = new.map_id; end if;
  if tg_op = 'UPDATE' then
    select n.body into kept from public.my_place_notes n where n.place_id = new.id and n.user_id = writer;
  end if;
  if not private.others_can_see(new.map_id) then
    if kept is not null then
      new.personal_notes := private.join_notes(kept, new.personal_notes);
      delete from public.my_place_notes n where n.place_id = new.id and n.user_id = writer;
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    insert into public.my_place_notes (place_id, user_id, body) values (new.id, writer, left(btrim(new.personal_notes), 4000))
    on conflict (place_id, user_id) do update set body = private.join_notes(kept, excluded.body), updated_at = now();
    new.personal_notes := null;
  end if;
  return new;
end;
$$;
create trigger places_keep_notes_private before update of personal_notes, map_id on public.places
for each row execute function private.keep_notes_private();

-- A new place has to exist before a note can point at it.
create function private.keep_new_notes_private()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.places p set personal_notes = p.personal_notes where p.id = new.id;
  return null;
end;
$$;
create trigger places_keep_new_notes_private after insert on public.places
for each row when (new.personal_notes is not null) execute function private.keep_new_notes_private();

create function private.move_notes_off(p_map_id uuid, p_owner uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.my_place_notes as mine (place_id, user_id, body)
  select p.id, p_owner, left(btrim(p.personal_notes), 4000) from public.places p
  where p.map_id = p_map_id and nullif(btrim(p.personal_notes), '') is not null
  on conflict (place_id, user_id) do update set body = private.join_notes(mine.body, excluded.body);
  update public.places set personal_notes = null where map_id = p_map_id and personal_notes is not null;
$$;

-- Runs before the public word check, which no longer needs to read private notes.
create function private.notes_off_before_public()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.move_notes_off(new.id, new.owner_id);
  return new;
end;
$$;
create trigger maps_a_notes_private before update of is_public on public.maps
for each row when (new.is_public and not old.is_public) execute function private.notes_off_before_public();

create function private.notes_off_before_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
begin
  select m.owner_id into owner from public.maps m where m.id = new.map_id;
  if owner <> new.user_id then perform private.move_notes_off(new.map_id, owner); end if;
  return new;
end;
$$;
create trigger map_members_notes_private before insert on public.map_members
for each row execute function private.notes_off_before_member();
revoke all on function private.keep_notes_private(), private.keep_new_notes_private(), private.move_notes_off(uuid, uuid),
  private.notes_off_before_public(), private.notes_off_before_member() from public, anon, authenticated;

-- Saves your own note and whether people on the map can read it. p_user is for the server only.
create function public.set_my_place_note(p_place_id uuid, p_body text, p_shared boolean default null, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := coalesce(auth.uid(), case when auth.role() = 'service_role' then p_user end);
  home public.maps;
  words text := nullif(btrim(left(p_body, 4000)), '');
  was_shared boolean;
begin
  select m.* into home from public.places p join public.maps m on m.id = p.map_id where p.id = p_place_id;
  if me is null or home.id is null or (
    home.owner_id <> me and not exists (select 1 from public.map_members mm where mm.map_id = home.id and mm.user_id = me)
  ) then
    raise exception 'You are not on this map.' using errcode = 'insufficient_privilege';
  end if;
  delete from public.my_place_notes n where n.place_id = p_place_id and n.user_id = me returning n.shared into was_shared;
  if not private.others_can_see(home.id) then
    update public.places p set personal_notes = words where p.id = p_place_id and p.personal_notes is distinct from words;
  elsif words is not null then
    insert into public.my_place_notes (place_id, user_id, body, shared)
    values (p_place_id, me, words, coalesce(p_shared, was_shared, false));
  end if;
end;
$$;
revoke all on function public.set_my_place_note(uuid, text, boolean, uuid) from public, anon;
grant execute on function public.set_my_place_note(uuid, text, boolean, uuid) to authenticated, service_role;

-- Your own notes on these maps, and the ones others on them chose to show. One call for every app.
create function public.place_notes_seen(p_map_ids uuid[], p_user uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with reader as (
    select coalesce(auth.uid(), case when auth.role() = 'service_role' then p_user end) as id
  ), mine as (
    select m.id, m.owner_id, exists (select 1 from public.map_members o where o.map_id = m.id and o.user_id <> m.owner_id) as has_others
    from public.maps m, reader r where m.id = any (p_map_ids)
      and (m.owner_id = r.id or exists (select 1 from public.map_members mm where mm.map_id = m.id and mm.user_id = r.id))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'place_id', n.place_id, 'body', n.body, 'mine', n.user_id = r.id, 'shared', n.shared, 'has_others', m.has_others,
    'by', case when n.user_id <> r.id then coalesce(w.display_name, f.display_name) end
  ) order by n.updated_at), '[]')
  from reader r cross join mine m
  join public.places p on p.map_id = m.id
  join public.my_place_notes n on n.place_id = p.id
  left join public.map_members w on w.map_id = m.id and w.user_id = n.user_id
  left join public.profiles f on f.id = n.user_id
  where n.user_id = r.id or (n.shared and (n.user_id = m.owner_id or w.user_id is not null));
$$;
revoke all on function public.place_notes_seen(uuid[], uuid) from public, anon;
grant execute on function public.place_notes_seen(uuid[], uuid) to authenticated, service_role;

-- The note history follows the same rule: research is for everyone, personal is for its writer.
drop policy place_notes_select_member on public.place_notes;
create policy place_notes_select_member on public.place_notes for select to authenticated
using (exists (
  select 1 from public.places p join public.maps m on m.id = p.map_id
  where p.id = place_notes.place_id and public.user_has_map_access(p.map_id, false)
    and (place_notes.kind = 'research' or coalesce(place_notes.added_by, m.owner_id) = (select auth.uid()))
));
drop policy place_notes_select_public on public.place_notes;
create policy place_notes_select_public on public.place_notes for select to anon
using (kind = 'research' and exists (
  select 1 from public.places p join public.maps m on m.id = p.map_id
  where p.id = place_notes.place_id and m.is_public and (m.share_scope = 'all' or p.visited)
));
drop policy place_notes_update_editor on public.place_notes;
create policy place_notes_update_editor on public.place_notes for update to authenticated
using ((kind = 'research' or added_by = (select auth.uid())) and exists (select 1 from public.places p where p.id = place_notes.place_id and public.user_has_map_access(p.map_id, true)))
with check ((kind = 'research' or added_by = (select auth.uid())) and exists (select 1 from public.places p where p.id = place_notes.place_id and public.user_has_map_access(p.map_id, true)));
drop policy place_notes_delete_editor on public.place_notes;
create policy place_notes_delete_editor on public.place_notes for delete to authenticated
using ((kind = 'research' or added_by = (select auth.uid())) and exists (select 1 from public.places p where p.id = place_notes.place_id and public.user_has_map_access(p.map_id, true)));

-- Notes already on shared or public maps move to whoever wrote them, as far as that was recorded.
insert into public.my_place_notes (place_id, user_id, body)
select p.id, coalesce(
  (select n.added_by from public.place_notes n where n.place_id = p.id and n.kind = 'personal' and n.body = left(btrim(p.personal_notes), 2000) and n.added_by is not null limit 1),
  p.added_by, m.owner_id
), left(btrim(p.personal_notes), 4000)
from public.places p join public.maps m on m.id = p.map_id
where nullif(btrim(p.personal_notes), '') is not null and private.others_can_see(p.map_id);
update public.places p set personal_notes = null where p.personal_notes is not null and private.others_can_see(p.map_id);
