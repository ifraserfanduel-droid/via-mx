import type { AtlasSnapshot, ClientMap, ListRecord } from "./types";

/** Places this close to a city's centre belong to it. The database uses the same distance. */
export const SAME_CITY_KM = 30;
const EARTH_RADIUS_KM = 6371;

export type Point = { lat: number; lng: number };
export type FilingMap = Pick<ClientMap, "id" | "kind" | "centerLat" | "centerLng" | "isEverywhere" | "accessRole">;

export function kmBetween(from: Point, to: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(rad(to.lat - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(rad(to.lng - from.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** A real city map, not the Everywhere one that is stored like a city. */
export function isCity(map: Pick<ClientMap, "kind" | "isEverywhere">): boolean {
  return map.kind === "hometown" && !map.isEverywhere;
}

function kmFrom(map: FilingMap, point: Point): number {
  if (!map.centerLat && !map.centerLng) return Number.POSITIVE_INFINITY;
  return kmBetween(point, { lat: map.centerLat, lng: map.centerLng });
}

/**
 * The map a place belongs on: the open one if the place is there, or else your nearest city.
 * Null means you have no city there yet, so it waits in Everywhere.
 */
export function mapForPlace(point: Point, maps: readonly FilingMap[], openMapId: string | null): string | null {
  const covers = (map: FilingMap) => !map.isEverywhere && kmFrom(map, point) <= SAME_CITY_KM;
  const open = maps.find((map) => map.id === openMapId);
  if (open && covers(open) && open.accessRole !== "viewer") return open.id;
  // Someone else's city is never filled without being asked.
  const mine = maps.filter((map) => isCity(map) && covers(map) && (map.accessRole ?? "owner") === "owner");
  return mine.sort((a, b) => kmFrom(a, point) - kmFrom(b, point))[0]?.id ?? null;
}

/** Where a place is saved: a map's id, Everywhere, or a city to start, such as "new:Rome". */
export const EVERYWHERE = "everywhere";
const NEW_CITY = "new:";
export const newCity = (city: string) => `${NEW_CITY}${city}`;
export const cityToStart = (saveTo: string) => (saveTo.startsWith(NEW_CITY) ? saveTo.slice(NEW_CITY.length).trim() || null : null);

export function listLabel(list: Pick<ListRecord, "name" | "onMap">): string {
  return list.onMap ? `${list.name} · ${list.onMap}` : list.name;
}

type Content = Pick<AtlasSnapshot, "map" | "lists" | "places" | "sources" | "notes" | "noteLinks">;

/** The Everywhere map with every other map's places on it. One saved on two maps is shown once, from your city. */
export function gatherEverywhere<T extends Content>(everywhere: T, others: readonly Content[]): T {
  const rank = (item: Content) => (isCity(item.map) ? 0 : 1);
  const seen = new Set(everywhere.places.map((place) => place.googlePlaceId).filter(Boolean));
  const gathered = { ...everywhere, lists: [...everywhere.lists], places: [...everywhere.places], sources: [...everywhere.sources], notes: [...everywhere.notes], noteLinks: [...everywhere.noteLinks] };
  for (const other of [...others].sort((a, b) => rank(a) - rank(b))) {
    const places = other.places.filter((place) => !place.googlePlaceId || !seen.has(place.googlePlaceId));
    places.forEach((place) => place.googlePlaceId && seen.add(place.googlePlaceId));
    const used = new Set(places.map((place) => place.listId));
    const ids = new Set(places.map((place) => place.id));
    gathered.places.push(...places);
    gathered.lists.push(...other.lists.filter((list) => used.has(list.id)).map((list) => ({ ...list, onMap: other.map.title })));
    gathered.sources.push(...other.sources.filter((source) => ids.has(source.placeId)));
    gathered.notes.push(...other.notes.filter((note) => ids.has(note.placeId)));
    gathered.noteLinks.push(...other.noteLinks);
  }
  return gathered;
}
