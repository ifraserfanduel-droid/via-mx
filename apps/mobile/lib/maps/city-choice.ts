import type { ClientMap } from "@via-mx/shared/domain/types";

import { isCity, kmBetween, SAME_CITY_KM } from "@via-mx/shared/domain/filing";

type Point = { lat: number; lng: number };
type NamedMap = Pick<ClientMap, "id" | "kind" | "title" | "destination" | "centerLat" | "centerLng" | "isEverywhere">;

/** A city picked from the search, such as Chester in "England, UK". */
export type CityChoice = Point & { name: string; region: string };

const MAX_DESTINATION = 80;

/** The full name kept on the map, so an assistant knows which Chester is meant. */
export function fullCityName(name: string, region: string): string {
  const full = region ? `${name}, ${region}` : name;
  return full.length <= MAX_DESTINATION ? full : name;
}

/** The part of a map's destination that its title leaves out, such as "England, UK". */
export function regionOf(map: Pick<ClientMap, "title" | "destination">): string {
  const start = `${map.title}, `;
  return map.destination?.startsWith(start) ? map.destination.slice(start.length) : "";
}

function sameName(value: string | null, city: string): boolean {
  return (value ?? "").trim().toLowerCase() === city.trim().toLowerCase();
}

/** Your map for a city. Two cities can share a name, so a known position has to match as well. */
export function findCityMap<T extends NamedMap>(maps: readonly T[], city: string, center?: Point): T | undefined {
  return maps.find((map) => {
    if (!isCity(map) || !(sameName(map.destination, city) || sameName(map.title, city))) return false;
    if (!center || (!map.centerLat && !map.centerLng)) return true;
    return kmBetween(center, { lat: map.centerLat, lng: map.centerLng }) <= SAME_CITY_KM;
  });
}
