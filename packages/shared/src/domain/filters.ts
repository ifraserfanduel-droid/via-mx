import { iconLabel, matchIconKey, type IconName } from "../icons/catalog";
import { presentSlices } from "../icons/present";
import { mapEmojiContext } from "../places/locale";
import { placePinView } from "../places/pin-view";
import { tagLabel } from "../places/taxonomy";
import type { SearchGroup } from "./searches";
import type { AtlasSnapshot, ListRecord, PlaceRecord } from "./types";

/** Legend icons that are stored under a different filter-tag id. */
const SLICE_FILTER_TAG: Record<string, string> = {
  "cocktail-bar": "great-cocktails",
  coffee: "specialty-coffee",
  family: "kid-friendly",
  candle: "date-night",
};

/** The filter-bar tag a legend icon toggles. */
export function legendFilterTag(iconKey: string): string {
  return SLICE_FILTER_TAG[iconKey] ?? iconKey;
}

/** The icon and name to show for a chosen filter tag, matching the button that turned it on. */
export function filterTagView(tag: string): { icon: IconName | null; label: string } {
  const sliceKey = Object.keys(SLICE_FILTER_TAG).find((key) => SLICE_FILTER_TAG[key] === tag);
  const icon = matchIconKey(sliceKey ?? tag);
  return { icon, label: icon ? iconLabel(icon) : tagLabel(tag) };
}

export function legendFilterActive(filters: MapFilters, iconKey: string): boolean {
  return filters.tags.includes(legendFilterTag(iconKey));
}

export function toggleLegendFilter(filters: MapFilters, iconKey: string): MapFilters {
  const tag = legendFilterTag(iconKey);
  const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
  return { ...filters, tags };
}

export function clearLegendFilters(filters: MapFilters, iconKeys: readonly string[]): MapFilters {
  const drop = new Set(iconKeys.map(legendFilterTag));
  return { ...filters, tags: filters.tags.filter((tag) => !drop.has(tag)) };
}

export function legendFilterCount(filters: MapFilters, iconKeys: readonly string[]): number {
  return iconKeys.reduce((count, key) => count + (legendFilterActive(filters, key) ? 1 : 0), 0);
}

export interface MapFilters {
  listId: string | null;
  visit: "all" | "visited" | "unvisited";
  dayId: string | null;
  tags: string[];
  price: number | null;
  query: string;
  /** Only places not opened yet. */
  onlyNew: boolean;
  /** Ids of the assistant searches to show. A place from any of them matches. */
  searches: string[];
}

/** What the New and search filters look places up in. */
export interface FilterContext {
  newIds: ReadonlySet<string>;
  searches: readonly SearchGroup[];
}

export function toggleSearch(filters: MapFilters, id: string): MapFilters {
  const searches = filters.searches.includes(id) ? filters.searches.filter((item) => item !== id) : [...filters.searches, id];
  return { ...filters, searches };
}

/** The icons drawn on a map's pins, most used first. */
export function legendKeys(places: readonly PlaceRecord[], lists: readonly ListRecord[], countryCode: string | null): string[] {
  const listById = new Map(lists.map((list) => [list.id, list]));
  const counts = new Map<string, number>();
  for (const place of places) {
    const view = placePinView(place, listById.get(place.listId) ?? null, { countryCode });
    for (const slice of presentSlices(view.slices)) {
      counts.set(slice.key, (counts.get(slice.key) ?? 0) + slice.weight);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
}

export const emptyFilters: MapFilters = {
  listId: null,
  visit: "all",
  dayId: null,
  tags: [],
  price: null,
  query: "",
  onlyNew: false,
  searches: [],
};

export function activeFilterCount(filters: MapFilters): number {
  return (
    filters.tags.length +
    (filters.price != null ? 1 : 0) +
    (filters.visit === "all" ? 0 : 1) +
    (filters.listId ? 1 : 0) +
    (filters.dayId ? 1 : 0) +
    (filters.query.trim() ? 1 : 0) +
    (filters.onlyNew ? 1 : 0) +
    filters.searches.length
  );
}

type FilterSnapshot = Pick<AtlasSnapshot, "places" | "stops"> & Partial<Pick<AtlasSnapshot, "lists" | "map">> & Partial<FilterContext>;

export function visiblePlaces(snapshot: FilterSnapshot, filters: MapFilters): PlaceRecord[] {
  const dayPlaceIds = filters.dayId
    ? new Set(snapshot.stops.filter((stop) => stop.dayId === filters.dayId).map((stop) => stop.placeId))
    : null;
  const query = filters.query.trim().toLowerCase();
  const searchPlaceIds =
    filters.searches.length > 0
      ? new Set((snapshot.searches ?? []).filter((search) => filters.searches.includes(search.id)).flatMap((search) => search.placeIds))
      : null;
  const countryCode = snapshot.map ? mapEmojiContext(snapshot.map).countryCode : null;
  return snapshot.places.filter((place) => {
    if (filters.onlyNew && !snapshot.newIds?.has(place.id)) return false;
    if (searchPlaceIds && !searchPlaceIds.has(place.id)) return false;
    if (filters.listId && place.listId !== filters.listId) return false;
    if (filters.visit === "visited" && !place.visited) return false;
    if (filters.visit === "unvisited" && place.visited) return false;
    if (dayPlaceIds && !dayPlaceIds.has(place.id)) return false;
    if (filters.price != null && place.priceLevel !== filters.price) return false;
    const tags = place.tags ?? [];
    if (filters.tags.length > 0) {
      const sliceKeys = presentedSliceKeys(place, snapshot, countryCode);
      if (filters.tags.some((tag) => !tagCoversPlace(tag, tags, sliceKeys))) return false;
    }
    if (query && !place.name.toLowerCase().includes(query)) return false;
    return true;
  });
}

/** A tag matches the place itself or any slice drawn on a split pin. Selected tags still all have to match. */
function tagCoversPlace(tag: string, placeTags: readonly string[], sliceKeys: readonly string[]): boolean {
  if (placeTags.includes(tag)) return true;
  return sliceKeys.some((key) => key === tag || legendFilterTag(key) === tag);
}

function presentedSliceKeys(place: PlaceRecord, snapshot: FilterSnapshot, countryCode: string | null): string[] {
  const list = snapshot.lists?.find((item) => item.id === place.listId) ?? null;
  const view = placePinView(place, list, { countryCode });
  return presentSlices(view.slices).map((slice) => slice.key);
}