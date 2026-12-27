import { presentSlices } from "../icons/present";
import { mapEmojiContext } from "../places/locale";
import { placePinView } from "../places/pin-view";
import type { AtlasSnapshot, PlaceRecord } from "./types";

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
  /** Only places not opened yet, or only those from the latest question to an assistant. */
  recent: RecentFilter | null;
}

export type RecentFilter = "new" | "ask";

/** The places each recent filter keeps. */
export type RecentPlaceIds = Record<RecentFilter, ReadonlySet<string>>;

export const emptyFilters: MapFilters = {
  listId: null,
  visit: "all",
  dayId: null,
  tags: [],
  price: null,
  query: "",
  recent: null,
};

export function activeFilterCount(filters: MapFilters): number {
  return (
    filters.tags.length +
    (filters.price != null ? 1 : 0) +
    (filters.visit === "all" ? 0 : 1) +
    (filters.listId ? 1 : 0) +
    (filters.dayId ? 1 : 0) +
    (filters.query.trim() ? 1 : 0) +
    (filters.recent ? 1 : 0)
  );
}

type FilterSnapshot = Pick<AtlasSnapshot, "places" | "stops"> & Partial<Pick<AtlasSnapshot, "lists" | "map">> & { recentIds?: RecentPlaceIds };

export function visiblePlaces(snapshot: FilterSnapshot, filters: MapFilters): PlaceRecord[] {
  const dayPlaceIds = filters.dayId
    ? new Set(snapshot.stops.filter((stop) => stop.dayId === filters.dayId).map((stop) => stop.placeId))
    : null;
  const query = filters.query.trim().toLowerCase();
  const countryCode = snapshot.map ? mapEmojiContext(snapshot.map).countryCode : null;
  return snapshot.places.filter((place) => {
    if (filters.recent && !snapshot.recentIds?.[filters.recent].has(place.id)) return false;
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