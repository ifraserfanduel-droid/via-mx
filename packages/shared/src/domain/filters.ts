import type { AtlasSnapshot, PlaceRecord } from "./types";

export interface MapFilters {
  listId: string | null;
  visit: "all" | "visited" | "unvisited";
  dayId: string | null;
  tags: string[];
  price: number | null;
  query: string;
}

export const emptyFilters: MapFilters = {
  listId: null,
  visit: "all",
  dayId: null,
  tags: [],
  price: null,
  query: "",
};

export function activeFilterCount(filters: MapFilters): number {
  return (
    filters.tags.length +
    (filters.price != null ? 1 : 0) +
    (filters.visit === "all" ? 0 : 1) +
    (filters.listId ? 1 : 0) +
    (filters.dayId ? 1 : 0) +
    (filters.query.trim() ? 1 : 0)
  );
}

type FilterSnapshot = Pick<AtlasSnapshot, "places" | "stops">;

export function visiblePlaces(snapshot: FilterSnapshot, filters: MapFilters): PlaceRecord[] {
  const dayPlaceIds = filters.dayId
    ? new Set(snapshot.stops.filter((stop) => stop.dayId === filters.dayId).map((stop) => stop.placeId))
    : null;
  const query = filters.query.trim().toLowerCase();
  return snapshot.places.filter((place) => {
    if (filters.listId && place.listId !== filters.listId) return false;
    if (filters.visit === "visited" && !place.visited) return false;
    if (filters.visit === "unvisited" && place.visited) return false;
    if (dayPlaceIds && !dayPlaceIds.has(place.id)) return false;
    if (filters.price != null && place.priceLevel !== filters.price) return false;
    const tags = place.tags ?? [];
    if (filters.tags.some((tag) => !tags.includes(tag))) return false;
    if (query && !place.name.toLowerCase().includes(query)) return false;
    return true;
  });
}