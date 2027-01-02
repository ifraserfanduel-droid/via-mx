-- Moving a place between maps can't put it on top of one in another map's Recently deleted either.
drop trigger places_deleted_ids_apart on public.places;
create trigger places_deleted_ids_apart before insert or update of id, map_id on public.places
for each row execute function private.keep_deleted_ids_apart();
