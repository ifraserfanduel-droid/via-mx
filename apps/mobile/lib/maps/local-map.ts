import type { ClientMap } from "@via-mx/shared/domain/types";

import { sortTrips } from "./map-groups";

export type MapView = "local" | "trips" | "discover";
export type CurrentPlace = { lat: number; lng: number; city: string | null };
type PickableMap = Pick<ClientMap, "id" | "kind" | "title" | "destination" | "centerLat" | "centerLng"> &
  Partial<Pick<ClientMap, "startDate" | "endDate">>;

export const SAME_CITY_KM = 30;
const EARTH_RADIUS_KM = 6371;

/** PostgREST filter: the database also lets everyone read public maps, which are not yours. */
export function ownMapsFilter(userId: string, sharedMapIds: string[]): string {
  const owned = `owner_id.eq.${userId}`;
  return sharedMapIds.length ? `${owned},id.in.(${sharedMapIds.join(",")})` : owned;
}

/** About 11 km, so a map made from your position does not record where you were standing. */
export function coarsePoint(here: CurrentPlace): { lat: number; lng: number } {
  const round = (value: number) => Math.round(value * 10) / 10;
  return { lat: round(here.lat), lng: round(here.lng) };
}

type Point = { lat: number; lng: number };

export function kmBetween(from: Point, to: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(rad(to.lat - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(rad(to.lng - from.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

function distanceKm(from: Point, map: PickableMap): number {
  if (!map.centerLat && !map.centerLng) return Number.POSITIVE_INFINITY;
  return kmBetween(from, { lat: map.centerLat, lng: map.centerLng });
}

/** The local map for where the person is standing, if they have one. */
export function localMapAt(maps: PickableMap[], here: CurrentPlace): string | null {
  const local = maps.filter((map) => map.kind === "hometown");
  const nearest = [...local].sort((a, b) => distanceKm(here, a) - distanceKm(here, b))[0];
  if (nearest && distanceKm(here, nearest) <= SAME_CITY_KM) return nearest.id;
  const city = here.city?.trim().toLowerCase();
  if (!city) return null;
  return local.find((map) => (map.destination ?? map.title).trim().toLowerCase() === city)?.id ?? null;
}

export function pickLocalMapId(maps: PickableMap[], here: CurrentPlace | null, lastId: string | null): string | null {
  const local = maps.filter((map) => map.kind === "hometown");
  const found = here ? localMapAt(local, here) : null;
  return found ?? local.find((map) => map.id === lastId)?.id ?? local[0]?.id ?? null;
}

export function pickMapId(
  maps: PickableMap[],
  view: MapView,
  currentId: string | null,
  here: CurrentPlace | null,
  lastLocalId: string | null,
  today: string,
): string | null {
  if (view === "discover") return null;
  const current = maps.find((map) => map.id === currentId);
  // An open map that is not in your list is someone else's public map.
  if (currentId && !current) return currentId;
  const kind = view === "local" ? "hometown" : "trip";
  if (current?.kind === kind) return current.id;
  if (view === "local") return pickLocalMapId(maps, here, lastLocalId);
  return sortTrips(maps.filter((map) => map.kind === "trip"), today)[0]?.id ?? null;
}
