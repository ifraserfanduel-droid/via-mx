import { SAME_CITY_KM, isCity, kmBetween, type Point } from "./filing";
import type { AtlasSnapshot, ClientMap, ListRecord, PlaceRecord } from "./types";

/** A place that lives in someone's city and is used by a trip. */
export interface LinkedTripPlace {
  place: PlaceRecord;
  list: Pick<ListRecord, "name" | "emoji" | "color">;
  /** It is from one of your own cities, so you can edit it. */
  mine: boolean;
  shareNotes: boolean;
}

/** A place you could add to a trip, and the map it is saved on. */
/** A list that exists only because places on it come from a city. */
export const isLinkedList = (listId: string) => listId.startsWith("linked:");

export interface SavedPlace {
  id: string;
  name: string;
  list: string;
  icon: string;
  city: string;
  tags: string[];
  visited: boolean;
}

/** What happens when someone keeps a friend's place: the map it is on, and whether it was there before. */
export interface KeptPlace {
  city: string;
  already: boolean;
}

export const keptText = (name: string, kept: KeptPlace) => `${name} ${kept.already ? "is already" : "is now"} in ${kept.city}.`;

/** The warning before deleting something trips use. `trips` has one title per use, so it can repeat. */
export function usedOnTripsText(trips: readonly string[], what: "place" | "map"): string | null {
  if (trips.length === 0) return null;
  const names = [...new Set(trips)];
  const shown = names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
  const label = `${names.length === 1 ? "trip" : "trips"} ${shown}`;
  return what === "place" ? `It will also come off your ${label}.` : `Its places will also come off your ${label}, and that can't be undone.`;
}

/** Someone else's place on a trip, which you could keep in your own city. */
export function canKeep(trip: Pick<AtlasSnapshot, "linksPlaces">, place: Pick<PlaceRecord, "linked" | "addedBy">, me: string | null): boolean {
  if (!trip.linksPlaces || !me) return false;
  return place.linked ? !place.linked.mine : place.addedBy !== null && place.addedBy !== me;
}

const SAME_SPOT_KM = 0.05;
const nameKey = (name: string) => name.trim().toLowerCase();

/** The lists that really belong to this map, which new places can go in. */
export function ownLists<T extends Pick<ListRecord, "linked">>(lists: readonly T[]): T[] {
  return lists.filter((list) => !list.linked);
}

/**
 * Shows linked places beside the trip's own, under a list of the same name.
 * Null means this server can't link places yet, so nothing about it is offered.
 */
export function withTripPlaces<T extends Pick<AtlasSnapshot, "map" | "lists" | "places">>(trip: T, linked: readonly LinkedTripPlace[] | null): T {
  if (!linked) return trip;
  const lists = [...trip.lists];
  const places = linked.map(({ place, list, mine, shareNotes }) => {
    let home = lists.find((item) => nameKey(item.name) === nameKey(list.name));
    if (!home) {
      home = { ...list, id: `linked:${nameKey(list.name)}`, mapId: trip.map.id, description: null, sortOrder: lists.length, createdAt: place.createdAt, linked: true };
      lists.push(home);
    }
    return { ...place, mapId: trip.map.id, listId: home.id, linked: { mine, shareNotes } };
  });
  return { ...trip, lists, places: [...trip.places, ...places], linksPlaces: true };
}

function tripPoints(map: Pick<ClientMap, "tripBrief" | "centerLat" | "centerLng">): Point[] {
  const stops = (map.tripBrief.stops ?? []).flatMap((stop) => (stop.lat != null && stop.lng != null ? [{ lat: stop.lat, lng: stop.lng }] : []));
  if (stops.length > 0) return stops;
  return map.centerLat || map.centerLng ? [{ lat: map.centerLat, lng: map.centerLng }] : [];
}

/** Your saved places near any stop on the trip that aren't on it already. */
export function savedNearTrip(
  trip: Pick<AtlasSnapshot, "map" | "places">,
  cities: readonly { map: Pick<ClientMap, "title" | "kind" | "isEverywhere">; lists: readonly ListRecord[]; places: readonly PlaceRecord[] }[],
): SavedPlace[] {
  const points = tripPoints(trip.map);
  const onTrip = new Set(trip.places.flatMap((place) => [place.id, place.googlePlaceId ?? place.id]));
  const found: SavedPlace[] = [];
  for (const { map, lists, places } of [...cities].sort((a, b) => Number(isCity(b.map)) - Number(isCity(a.map)))) {
    if (map.kind !== "hometown") continue;
    for (const place of places) {
      if (onTrip.has(place.id) || (place.googlePlaceId && onTrip.has(place.googlePlaceId))) continue;
      if (!points.some((point) => kmBetween(point, place) <= SAME_CITY_KM)) continue;
      // Your copy of a friend's place has its own id, and may have no Google one to match.
      if (trip.places.some((item) => nameKey(item.name) === nameKey(place.name) && kmBetween(item, place) < SAME_SPOT_KM)) continue;
      if (place.googlePlaceId) onTrip.add(place.googlePlaceId);
      const list = lists.find((item) => item.id === place.listId);
      found.push({ id: place.id, name: place.name, list: list?.name ?? "", icon: place.icon ?? list?.emoji ?? "map", city: map.title, tags: place.tags, visited: place.visited });
    }
  }
  return found.sort((a, b) => a.city.localeCompare(b.city) || a.list.localeCompare(b.list) || a.name.localeCompare(b.name));
}
