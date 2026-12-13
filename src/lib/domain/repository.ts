import type {
  ApiKeyPublic,
  ItineraryStopRecord,
  ListRecord,
  MapRecord,
  PlaceRecord,
  StoredApiKey,
  TripDayRecord,
} from "@/lib/domain/types";

export type MapPatch = Partial<Omit<MapRecord, "id" | "ownerId" | "createdAt">>;
export type ListPatch = Partial<Omit<ListRecord, "id" | "mapId" | "createdAt">>;
export type PlacePatch = Partial<Omit<PlaceRecord, "id" | "mapId" | "createdAt">>;
export type DayPatch = Partial<Omit<TripDayRecord, "id" | "mapId">>;
export type StopPatch = Partial<Omit<ItineraryStopRecord, "id" | "dayId" | "placeId">>;

export interface AtlasRepository {
  listMaps(ownerId: string): Promise<MapRecord[]>;
  getMapForOwner(ownerId: string, mapId: string): Promise<MapRecord | null>;
  getMapById(mapId: string): Promise<MapRecord | null>;
  getMapBySlug(slug: string): Promise<MapRecord | null>;
  slugTaken(slug: string): Promise<boolean>;
  insertMap(map: MapRecord): Promise<void>;
  patchMap(ownerId: string, mapId: string, patch: MapPatch): Promise<MapRecord | null>;
  deleteMap(ownerId: string, mapId: string): Promise<boolean>;

  listsForMap(mapId: string): Promise<ListRecord[]>;
  getList(listId: string): Promise<ListRecord | null>;
  insertList(list: ListRecord): Promise<void>;
  patchList(listId: string, patch: ListPatch): Promise<ListRecord | null>;
  deleteList(listId: string): Promise<boolean>;

  placesForMap(mapId: string): Promise<PlaceRecord[]>;
  placesForOwner(
    ownerId: string,
    filter?: { mapId?: string; visitedOnly?: boolean },
  ): Promise<PlaceRecord[]>;
  getPlace(placeId: string): Promise<PlaceRecord | null>;
  insertPlace(place: PlaceRecord): Promise<void>;
  patchPlace(placeId: string, patch: PlacePatch): Promise<PlaceRecord | null>;
  deletePlace(placeId: string): Promise<boolean>;

  daysForMap(mapId: string): Promise<TripDayRecord[]>;
  getDay(dayId: string): Promise<TripDayRecord | null>;
  insertDay(day: TripDayRecord): Promise<void>;
  patchDay(dayId: string, patch: DayPatch): Promise<TripDayRecord | null>;
  deleteDay(dayId: string): Promise<boolean>;

  stopsForMap(mapId: string): Promise<ItineraryStopRecord[]>;
  getStop(stopId: string): Promise<ItineraryStopRecord | null>;
  insertStop(stop: ItineraryStopRecord): Promise<void>;
  patchStop(stopId: string, patch: StopPatch): Promise<ItineraryStopRecord | null>;
  deleteStop(stopId: string): Promise<boolean>;
  setStopOrder(dayId: string, orderedIds: string[]): Promise<void>;

  listApiKeys(ownerId: string): Promise<ApiKeyPublic[]>;
  insertApiKey(key: StoredApiKey): Promise<void>;
  revokeApiKey(ownerId: string, keyId: string, revokedAt: string): Promise<boolean>;
  findActiveKeyByHash(hash: string): Promise<{ id: string; ownerId: string } | null>;
  touchApiKey(id: string, lastUsedAt: string): Promise<void>;
}
