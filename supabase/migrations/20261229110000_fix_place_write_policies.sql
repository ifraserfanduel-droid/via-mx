-- Adding or editing a place failed with "infinite recursion detected in policy for relation places":
-- the write policies on places read lists, and the read policy on lists reads places.
-- The list check now runs in a function, so it no longer triggers the policy on lists.
-- It also compares the list with the place's own map; before, it compared the list's map with itself.

create or replace function public.list_on_map(target_list uuid, target_map uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.lists l where l.id = target_list and l.map_id = target_map);
$$;

revoke all on function public.list_on_map(uuid, uuid) from public, anon;
grant execute on function public.list_on_map(uuid, uuid) to authenticated;

alter policy places_insert on public.places
with check (
  exists (select 1 from public.maps m where m.id = places.map_id and m.owner_id = (select auth.uid()))
  and public.list_on_map(places.list_id, places.map_id)
);

alter policy places_update on public.places
with check (
  exists (select 1 from public.maps m where m.id = places.map_id and m.owner_id = (select auth.uid()))
  and public.list_on_map(places.list_id, places.map_id)
);
