-- Editors get the same check as owners: a place can only go into a list on its own map.
alter policy places_insert_editor on public.places
with check (public.user_has_map_access(map_id, true) and public.list_on_map(list_id, map_id));

alter policy places_update_editor on public.places
with check (public.user_has_map_access(map_id, true) and public.list_on_map(list_id, map_id));
