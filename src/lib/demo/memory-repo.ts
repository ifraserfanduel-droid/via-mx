import { hashesMatch } from "@/lib/auth/api-key";
import type {
  ApiKeyPublic,
  ItineraryStopRecord,
  ListRecord,
  MapRecord,
  PlaceRecord,
  StoredApiKey,
  TripDayRecord,
} from "@/lib/domain/types";
import type {
  AtlasRepository,
  DayPatch,
  ListPatch,
  MapPatch,
  PlacePatch,
  StopPatch,
} from "@/lib/domain/repository";
import { forgetMapProvenance, forgetPlaceProvenance, planMemory } from "@/lib/demo/plan-memory";
import type { DemoDb } from "@/lib/demo/seed";

function patchById<T extends { id: string }>(rows: T[], id: string, patch: Partial<T>): T | null {
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return null;
  const current = rows[index];
  const next = { ...current, ...patch, id: current.id };
  rows[index] = next;
  return next;
}

export function createMemoryRepository(db: DemoDb): AtlasRepository {
  return {
    async listMaps(ownerId) {
      return db.maps.filter((map) => map.ownerId === ownerId);
    },
    async getMapForOwner(ownerId, mapId) {
      return db.maps.find((map) => map.id === mapId && map.ownerId === ownerId) ?? null;
    },
    async getMapById(mapId) {
      return db.maps.find((map) => map.id === mapId) ?? null;
    },
    async getMapBySlug(slug) {
      return db.maps.find((map) => map.slug === slug) ?? null;
    },
    async slugTaken(slug) {
      return db.maps.some((map) => map.slug === slug);
    },
    async insertMap(map) {
      db.maps.push(map);
    },
    async patchMap(ownerId, mapId, patch: MapPatch) {
      const current = db.maps.find((map) => map.id === mapId && map.ownerId === ownerId);
      if (!current) return null;
      return patchById<MapRecord>(db.maps, mapId, patch);
    },
    async deleteMap(ownerId, mapId) {
      const current = db.maps.find((map) => map.id === mapId && map.ownerId === ownerId);
      if (!current) return false;
      const dayIds = new Set(db.days.filter((day) => day.mapId === mapId).map((day) => day.id));
      db.stops = db.stops.filter((stop) => !dayIds.has(stop.dayId));
      db.days = db.days.filter((day) => day.mapId !== mapId);
      db.places = db.places.filter((place) => place.mapId !== mapId);
      db.lists = db.lists.filter((list) => list.mapId !== mapId);
      db.members = db.members.filter((member) => member.mapId !== mapId);
      db.invites = db.invites.filter((invite) => invite.mapId !== mapId);
      db.locations = db.locations.filter((location) => location.mapId !== mapId);
      forgetMapProvenance(db, mapId);
      db.maps = db.maps.filter((map) => map.id !== mapId);
      return true;
    },
    async listsForMap(mapId) {
      return db.lists.filter((list) => list.mapId === mapId);
    },
    async getList(listId) {
      return db.lists.find((list) => list.id === listId) ?? null;
    },
    async insertList(list) {
      db.lists.push(list);
    },
    async patchList(listId, patch: ListPatch) {
      return patchById<ListRecord>(db.lists, listId, patch);
    },
    async deleteList(listId) {
      const list = db.lists.find((item) => item.id === listId);
      if (!list) return false;
      const placeIds = new Set(db.places.filter((place) => place.listId === listId).map((place) => place.id));
      db.stops = db.stops.filter((stop) => !placeIds.has(stop.placeId));
      db.places = db.places.filter((place) => place.listId !== listId);
      db.lists = db.lists.filter((item) => item.id !== listId);
      return true;
    },
    async placesForMap(mapId) {
      return db.places.filter((place) => place.mapId === mapId);
    },
    async placesForOwner(ownerId, filter) {
      const mapIds = new Set(db.maps.filter((map) => map.ownerId === ownerId).map((map) => map.id));
      return db.places.filter((place) => {
        if (!mapIds.has(place.mapId)) return false;
        if (filter?.mapId && place.mapId !== filter.mapId) return false;
        if (filter?.visitedOnly && !place.visited) return false;
        return true;
      });
    },
    async getPlace(placeId) {
      return db.places.find((place) => place.id === placeId) ?? null;
    },
    async insertPlace(place) {
      db.places.push(place);
    },
    async patchPlace(placeId, patch: PlacePatch) {
      return patchById<PlaceRecord>(db.places, placeId, patch);
    },
    async deletePlace(placeId) {
      const place = db.places.find((item) => item.id === placeId);
      if (!place) return false;
      db.stops = db.stops.filter((stop) => stop.placeId !== placeId);
      forgetPlaceProvenance(db, placeId);
      db.places = db.places.filter((item) => item.id !== placeId);
      return true;
    },
    async linkedPlaces() {
      return null;
    },
    async linkPlaces() {
      throw new Error("The demo can't use saved places on a trip.");
    },
    async unlinkPlace() {
      return false;
    },
    async fileTripPlaces() {
      return {};
    },
    async keepTripPlace() {
      throw new Error("The demo can't keep places from a trip.");
    },
    async shareTripNotes() {
      return false;
    },
    async canLinkPlaces() {
      return false;
    },
    async placeOnSharedTrip() {
      return null;
    },
    async tripsUsingPlaces() {
      return [];
    },
    async tripsUsing() {
      return [];
    },
    async tripPlacePhotos() {
      return null;
    },
    async personNotes() {
      return [];
    },
    async setPersonNote() {
      return false;
    },
    async provenanceForPlaces() {
      return { sources: [], notes: [], noteLinks: [] };
    },
    async daysForMap(mapId) {
      return db.days.filter((day) => day.mapId === mapId);
    },
    async getDay(dayId) {
      return db.days.find((day) => day.id === dayId) ?? null;
    },
    async insertDay(day) {
      db.days.push(day);
    },
    async patchDay(dayId, patch: DayPatch) {
      return patchById<TripDayRecord>(db.days, dayId, patch);
    },
    async deleteDay(dayId) {
      const day = db.days.find((item) => item.id === dayId);
      if (!day) return false;
      db.stops = db.stops.filter((stop) => stop.dayId !== dayId);
      db.days = db.days.filter((item) => item.id !== dayId);
      return true;
    },
    async stopsForMap(mapId) {
      const dayIds = new Set(db.days.filter((day) => day.mapId === mapId).map((day) => day.id));
      return db.stops.filter((stop) => dayIds.has(stop.dayId));
    },
    async getStop(stopId) {
      return db.stops.find((stop) => stop.id === stopId) ?? null;
    },
    async insertStop(stop) {
      db.stops.push(stop);
    },
    async patchStop(stopId, patch: StopPatch) {
      return patchById<ItineraryStopRecord>(db.stops, stopId, patch);
    },
    async deleteStop(stopId) {
      const before = db.stops.length;
      db.stops = db.stops.filter((stop) => stop.id !== stopId);
      return db.stops.length !== before;
    },
    async setStopOrder(dayId, orderedIds) {
      const rank = new Map(orderedIds.map((id, index) => [id, index]));
      for (const stop of db.stops) {
        if (stop.dayId === dayId && rank.has(stop.id)) {
          stop.sortOrder = rank.get(stop.id) ?? stop.sortOrder;
        }
      }
    },
    async listApiKeys(ownerId) {
      return db.apiKeys
        .filter((key) => key.ownerId === ownerId)
        .map(toPublicKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async insertApiKey(key) {
      db.apiKeys.push(key);
    },
    async revokeApiKey(ownerId, keyId, revokedAt) {
      const key = db.apiKeys.find((item) => item.id === keyId && item.ownerId === ownerId);
      if (!key || key.revokedAt) return false;
      key.revokedAt = revokedAt;
      return true;
    },
    async findActiveKeyByHash(hash) {
      const key = db.apiKeys.find((item) => hashesMatch(item.keyHash, hash) && !item.revokedAt);
      if (!key) return null;
      return { id: key.id, ownerId: key.ownerId };
    },
    async touchApiKey(id, lastUsedAt) {
      const key = db.apiKeys.find((item) => item.id === id);
      if (key) key.lastUsedAt = lastUsedAt;
    },
    ...planMemory(db),
  };
}

function toPublicKey(key: StoredApiKey): ApiKeyPublic {
  return {
    id: key.id,
    label: key.label,
    keyPrefix: key.keyPrefix,
    createdAt: key.createdAt,
    lastUsedAt: key.lastUsedAt,
    revokedAt: key.revokedAt,
  };
}

export type { ItineraryStopRecord, ListRecord, MapRecord, PlaceRecord, TripDayRecord };
