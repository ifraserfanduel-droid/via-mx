import { filterTagView, type FilterContext, type MapFilters } from "./filters";
import type { ListRecord, PlaceRecord } from "./types";

/** A named, hand-picked set of one map's places that other people can open. The map itself stays private. */
export interface MapShare {
  id: string;
  mapId: string;
  mapTitle: string;
  title: string;
  slug: string;
  /** Off: the link stops working for everyone. */
  isPublic: boolean;
  /** Off: only people with the link can find it. */
  inDiscover: boolean;
  includeNotes: boolean;
  placeIds: string[];
  updatedAt: string;
}

export const SHARE_TITLE_LIMIT = 80;
export const SHARE_COLUMNS =
  "id, map_id, title, slug, is_public, in_discover, include_notes, updated_at, maps(title), map_share_places(place_id)";

export function shareFromRow(row: Record<string, unknown>): MapShare {
  const map = row.maps as { title?: unknown } | null | undefined;
  const places = Array.isArray(row.map_share_places) ? (row.map_share_places as { place_id?: unknown }[]) : [];
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    mapTitle: typeof map?.title === "string" ? map.title : "",
    title: String(row.title),
    slug: String(row.slug),
    isPublic: row.is_public === true,
    inDiscover: row.in_discover === true,
    includeNotes: row.include_notes === true,
    placeIds: places.map((item) => String(item.place_id)),
    updatedAt: String(row.updated_at),
  };
}

export type ShareDraft = Pick<MapShare, "mapId" | "title" | "isPublic" | "inDiscover" | "includeNotes" | "placeIds"> & {
  id: string | null;
};

/** The arguments of the save_map_share() database function. */
export function shareArguments(draft: ShareDraft) {
  return {
    target_map: draft.mapId,
    target_share: draft.id,
    share_title: draft.title.trim(),
    place_ids: draft.placeIds,
    make_public: draft.isPublic,
    with_notes: draft.includeNotes,
    show_in_discover: draft.inDiscover,
  };
}

/** A first name for a version, from what the filters show: "Edinburgh: Vegan". */
export function suggestShareTitle(
  mapTitle: string,
  filters: MapFilters,
  lists: readonly ListRecord[],
  searches: FilterContext["searches"],
): string {
  const named = [
    ...filters.tags.map((tag) => filterTagView(tag).label),
    ...searches.filter((search) => filters.searches.includes(search.id)).map((search) => search.label),
    ...lists.filter((list) => list.id === filters.listId).map((list) => list.name),
  ];
  return [mapTitle, named.join(" & ")].filter(Boolean).join(": ").slice(0, SHARE_TITLE_LIMIT);
}

/** Saved places whose name, address or list matches the typed words, names first. */
export function searchSaved(
  places: readonly PlaceRecord[],
  lists: readonly ListRecord[],
  query: string,
  limit = 5,
): PlaceRecord[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const listNames = new Map(lists.map((list) => [list.id, list.name]));
  const inName = (place: PlaceRecord) => words.every((word) => fold(place.name).includes(word));
  return places
    .filter((place) => {
      const text = fold([place.name, place.address, listNames.get(place.listId)].filter(Boolean).join(" "));
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => Number(inName(b)) - Number(inName(a)) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
