import type { ClientMap } from "@via-mx/shared/domain/types";

import { isCity, kmBetween, SAME_CITY_KM } from "@via-mx/shared/domain/filing";

/**
 * `googleId` is the same for one place saved on two maps. `linked` is a city's place counted on a trip that uses it,
 * so it is not one more saved place, and a friend's has no position.
 */
export type PlacePoint = { mapId: string; lat: number; lng: number; tags?: string[]; googleId?: string | null; linked?: boolean };
/** A city you have saved places in. `mapId` is the map holding most of them. */
export type SavedCity = { name: string; mapId: string; count: number; lat: number; lng: number };
type Cluster = { lat: number; lng: number; points: PlacePoint[] };
type CityMap = Pick<ClientMap, "id" | "kind" | "title" | "destination" | "centerLat" | "centerLng" | "tripBrief" | "isEverywhere">;

/** Groups the places that are not in a city you already have a map for. */
export function placeClusters(maps: readonly CityMap[], points: readonly PlacePoint[]): Cluster[] {
  const cityMaps = maps.filter(isCity);
  const centred = cityMaps.filter((map) => map.centerLat || map.centerLng);
  const uncentred = new Set(cityMaps.filter((map) => !centred.includes(map)).map((map) => map.id));
  const clusters: Cluster[] = [];
  for (const point of points) {
    if (point.linked || uncentred.has(point.mapId)) continue;
    if (centred.some((map) => kmBetween(point, { lat: map.centerLat, lng: map.centerLng }) <= SAME_CITY_KM)) continue;
    const cluster = clusters.find((item) => kmBetween(point, item) <= SAME_CITY_KM);
    if (cluster) cluster.points.push(point);
    else clusters.push({ lat: point.lat, lng: point.lng, points: [point] });
  }
  return clusters;
}

const cityKey = (name: string) => name.trim().toLowerCase();

function busiestMap(points: readonly PlacePoint[]): string {
  const counts = new Map<string, number>();
  for (const point of points) counts.set(point.mapId, (counts.get(point.mapId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

/** Uses the name you gave a trip stop, or else asks `lookUp`. Cities that already have a map are left out. */
export async function nameCities(
  clusters: readonly Cluster[],
  maps: readonly CityMap[],
  lookUp: (lat: number, lng: number) => Promise<string | null>,
): Promise<SavedCity[]> {
  const taken = new Set(
    maps.filter(isCity).flatMap((map) => [cityKey(map.destination ?? ""), cityKey(map.title)]),
  );
  const stops = maps.flatMap((map) => (map.kind === "trip" ? map.tripBrief.stops ?? [] : []));
  const merged = new Map<string, Cluster & { name: string }>();
  for (const cluster of clusters) {
    const stop = stops.find(
      ({ lat, lng }) => lat != null && lng != null && kmBetween(cluster, { lat, lng }) <= SAME_CITY_KM,
    );
    const name = (stop?.name ?? (await lookUp(cluster.lat, cluster.lng)))?.trim();
    if (!name || taken.has(cityKey(name))) continue;
    const same = merged.get(cityKey(name));
    if (same) same.points.push(...cluster.points);
    else merged.set(cityKey(name), { ...cluster, name, points: [...cluster.points] });
  }
  return [...merged.values()]
    .map(({ name, lat, lng, points }) => ({ name, lat, lng, count: points.length, mapId: busiestMap(points) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every place on your own maps, with one saved on two maps counted once. */
export function everyPlace(points: readonly PlacePoint[], ownMapIds: ReadonlySet<string>): PlacePoint[] {
  const seen = new Set<string>();
  return points.filter(({ mapId, googleId, linked }) => {
    if (linked || !ownMapIds.has(mapId) || (googleId && seen.has(googleId))) return false;
    if (googleId) seen.add(googleId);
    return true;
  });
}

const PLACE_KINDS = [
  { tags: ["restaurant"], one: "restaurant", many: "restaurants" },
  { tags: ["bar", "pub"], one: "bar", many: "bars" },
  { tags: ["cafe"], one: "cafe", many: "cafes" },
];

/** What a map holds, such as "16 restaurants, 14 bars, 3 others". Each place is counted once. */
export function placeBreakdown(points: readonly PlacePoint[]): string {
  const counts = PLACE_KINDS.map(() => 0);
  let others = 0;
  for (const { tags = [] } of points) {
    const kind = PLACE_KINDS.findIndex((item) => item.tags.some((tag) => tags.includes(tag)));
    if (kind < 0) others += 1;
    else counts[kind]! += 1;
  }
  if (others === points.length) return "";
  return [
    ...PLACE_KINDS.map(({ one, many }, index) => ({ count: counts[index]!, label: counts[index] === 1 ? one : many })),
    { count: others, label: others === 1 ? "other" : "others" },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, label }) => `${count} ${label}`)
    .join(", ");
}
