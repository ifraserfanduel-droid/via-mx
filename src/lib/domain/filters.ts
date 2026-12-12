import type { AtlasSnapshot, PlaceRecord } from "@/lib/domain/types";

export interface MapFilters {
  listId: string | null;
  visit: "all" | "visited" | "unvisited";
  dayId: string | null;
}

export const emptyFilters: MapFilters = { listId: null, visit: "all", dayId: null };

export function visiblePlaces(snapshot: Pick<AtlasSnapshot, "places" | "stops">, filters: MapFilters): PlaceRecord[] {
  const dayPlaceIds = filters.dayId
    ? new Set(snapshot.stops.filter((stop) => stop.dayId === filters.dayId).map((stop) => stop.placeId))
    : null;
  return snapshot.places.filter((place) => {
    if (filters.listId && place.listId !== filters.listId) return false;
    if (filters.visit === "visited" && !place.visited) return false;
    if (filters.visit === "unvisited" && place.visited) return false;
    if (dayPlaceIds && !dayPlaceIds.has(place.id)) return false;
    return true;
  });
}
