import type { LinkedTripPlace } from "@via-mx/shared/domain/trip-places";

import type { AtlasRepository } from "@/lib/domain/repository";
import type { MapRecord, PlaceRecord } from "@/lib/domain/types";

export function linkedPlaces(repo: AtlasRepository, map: Pick<MapRecord, "id" | "kind">): Promise<LinkedTripPlace[] | null> {
  return map.kind === "trip" ? repo.linkedPlaces(map.id) : Promise.resolve(null);
}

/** Files what someone just added to their own trip in their city. A place that was already there keeps its own id. */
export async function fileOnTrip(repo: AtlasRepository, map: Pick<MapRecord, "id" | "kind">, placeIds: string[]): Promise<Record<string, string>> {
  return map.kind === "trip" && placeIds.length > 0 ? repo.fileTripPlaces(map.id, placeIds) : {};
}

/** Every place a plan for this map can use: its own, and those a trip uses from people's cities. */
export async function placesToPlan(repo: AtlasRepository, map: Pick<MapRecord, "id" | "kind">): Promise<PlaceRecord[]> {
  const [own, linked] = await Promise.all([repo.placesForMap(map.id), linkedPlaces(repo, map)]);
  return [...own, ...(linked ?? []).map(({ place }) => ({ ...place, mapId: map.id }))];
}
