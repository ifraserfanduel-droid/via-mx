-- A place can't be renumbered to match one in another map's Recently deleted either.
drop trigger places_deleted_ids_apart on public.places;
create trigger places_deleted_ids_apart before insert or update of id on public.places
for each row execute function private.keep_deleted_ids_apart();

-- What one map keeps in Recently deleted is never replaced by a place deleted from another map.
create function private.keep_deleted_row_on_its_map() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.map_id is distinct from old.map_id then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function private.keep_deleted_row_on_its_map() from public, anon, authenticated;
create trigger deleted_places_stay_on_their_map before update on public.deleted_places
for each row execute function private.keep_deleted_row_on_its_map();
