import * as Crypto from "expo-crypto";

import {
  assertReorderStops,
  assertSameMapList,
  assertStopOnMap,
  buildItineraryStop,
  buildMapPatch,
  buildNewList,
  buildNewMap,
  buildNewPlace,
  buildPlacePatch,
  buildTripDay,
  buildVisitedPatch,
  duplicateStopWarning,
  type AddPlaceInput,
  type CreateListInput,
  type CreateMapInput,
  type MarkVisitedInput,
  type UpdateMapInput,
  type UpdatePlaceInput,
} from "@via-mx/shared/domain/atlas-mutations";
import { DomainError, isDomainError } from "@via-mx/shared/domain/errors";
import type { AtlasSnapshot, ClientMap, ItineraryStopRecord, ListRecord, PlaceRecord, ShareScope } from "@via-mx/shared/domain/types";
import { nowIso } from "@via-mx/shared/domain/text";
import { toPriceLevel } from "@via-mx/shared/places/tag-utils";

import { loadAtlasSnapshot, listOwnedMaps } from "@/lib/atlas/load-atlas";
import {
  deleteDayRow,
  deleteMap,
  deletePlaceRow,
  deleteStopRow,
  insertDay,
  insertList,
  insertMap,
  insertPlace,
  insertStop,
  linkPlaceRows,
  unlinkPlaceRow,
  fileTripPlaceRows,
  saveMyNote,
  shareTripNotes,
  patchDay,
  patchList,
  patchMap,
  patchPlace,
  patchStop,
  setStopOrder,
  touchMapUpdated,
} from "@/lib/atlas/writes";

export type MutationResult<T = AtlasSnapshot> = { ok: true; data: T } | { ok: false; error: string; code?: string };

function wrap<T>(work: () => Promise<T>): Promise<MutationResult<T>> {
  return work()
    .then((data) => ({ ok: true as const, data }))
    .catch((error: unknown) => {
      if (isDomainError(error)) return { ok: false as const, error: error.message, code: error.code };
      const message = error instanceof Error ? error.message : "Something went wrong.";
      return { ok: false as const, error: message };
    });
}

async function reload(mapId: string): Promise<AtlasSnapshot> {
  return loadAtlasSnapshot(mapId);
}

function listOnMap(snapshot: AtlasSnapshot, listId: string): ListRecord {
  const list = snapshot.lists.find((item) => item.id === listId);
  if (!list) throw new DomainError("NOT_FOUND", "List not found.");
  return list;
}

function placeOnMap(snapshot: AtlasSnapshot, placeId: string): PlaceRecord {
  const place = snapshot.places.find((item) => item.id === placeId);
  if (!place) throw new DomainError("NOT_FOUND", "Place not found.");
  return place;
}

/** Your note is saved apart from the place, so only you can read it unless you show it. */
async function patchPlaceAndNote(place: PlaceRecord, patch: Partial<PlaceRecord>): Promise<void> {
  const { personalNotes, ...rest } = patch;
  const changed = personalNotes !== undefined && (personalNotes ?? "") !== (place.personalNotes ?? "");
  const kept = !changed || (await saveMyNote(place.id, personalNotes));
  await patchPlace(place.id, kept ? rest : patch);
}

export function createAtlasMutations(ownerId: string, getSnapshot: () => AtlasSnapshot | null) {
  /** Editing a place from the world map keeps the world map open. */
  const stay = (mapId: string) => {
    const open = getSnapshot()?.map;
    return reload(open?.isEverywhere ? open.id : mapId);
  };

  return {
    /** The world map of everything saved, made the first time it is opened. */
    async openEverywhere() {
      return wrap(async () => {
        const find = async () => (await listOwnedMaps(ownerId)).find((map) => map.isEverywhere)?.id;
        const existing = await find();
        if (existing) return reload(existing);
        const id = Crypto.randomUUID();
        try {
          await insertMap({ ...buildNewMap(ownerId, id, { title: "Everywhere", kind: "hometown", coverEmoji: "map" }), isEverywhere: true });
        } catch (error) {
          // The website may have made it at the same moment. There is only ever one.
          const other = await find();
          if (!other) throw error;
          return reload(other);
        }
        return reload(id);
      });
    },

    async createMap(input: CreateMapInput) {
      return wrap(async () => {
        const id = Crypto.randomUUID();
        const map = buildNewMap(ownerId, id, input);
        await insertMap(map);
        return reload(id);
      });
    },

    async deleteMap(mapId: string) {
      return wrap(async () => {
        await deleteMap(ownerId, mapId);
        const maps = await listOwnedMaps(ownerId);
        const nextId = (maps.find((map) => !map.isEverywhere) ?? maps[0])?.id;
        if (!nextId) throw new DomainError("NOT_FOUND", "No maps left.");
        return reload(nextId);
      });
    },

    async updateMap(mapId: string, input: UpdateMapInput) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot || snapshot.map.id !== mapId) await reload(mapId);
        const current = getSnapshot()?.map ?? (await reload(mapId)).map;
        const patch = buildMapPatch(current, input);
        await patchMap(ownerId, mapId, patch);
        return reload(mapId);
      });
    },

    async createList(input: Omit<CreateListInput, "sortOrder">) {
      return wrap(async () => {
        const snapshot = getSnapshot() ?? (await reload(input.mapId));
        const id = Crypto.randomUUID();
        const list = buildNewList(id, { ...input, sortOrder: snapshot.lists.length });
        await insertList(list);
        await touchMapUpdated(input.mapId, ownerId);
        return reload(input.mapId);
      });
    },

    async updateList(listId: string, patch: { name?: string; emoji?: string; color?: string; description?: string | null }) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const list = listOnMap(snapshot, listId);
        await patchList(listId, patch);
        await touchMapUpdated(list.mapId, ownerId);
        return stay(list.mapId);
      });
    },

    async addPlace(input: AddPlaceInput) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const list = listOnMap(snapshot, input.listId);
        const id = Crypto.randomUUID();
        const place = buildNewPlace(id, snapshot.map.id, ownerId, input);
        assertSameMapList(place, list);
        await insertPlace(place);
        if (snapshot.map.centerLat === 0 && snapshot.map.centerLng === 0) {
          await patchMap(ownerId, snapshot.map.id, {
            centerLat: place.lat,
            centerLng: place.lng,
          });
        } else {
          await touchMapUpdated(snapshot.map.id, ownerId);
        }
        if (snapshot.map.kind === "trip") await fileTripPlaceRows(snapshot.map.id, [place.id]);
        return reload(snapshot.map.id);
      });
    },

    async updatePlace(placeId: string, input: UpdatePlaceInput & { priceLevel?: number | null; visitedOn?: string | null }) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const place = placeOnMap(snapshot, placeId);
        let nextListId = place.listId;
        if (input.listId && input.listId !== place.listId) {
          const list = listOnMap(snapshot, input.listId);
          assertSameMapList(place, list);
          nextListId = list.id;
        }
        const patch = buildPlacePatch(place, input, nextListId);
        // On a trip it shows under one of the trip's lists. Its own list is in its city.
        if (place.linked) delete patch.listId;
        if (input.priceLevel !== undefined) {
          patch.priceLevel = input.priceLevel == null ? null : toPriceLevel(input.priceLevel);
        }
        if (input.visitedOn !== undefined) {
          patch.visitedOn = input.visitedOn;
        }
        await patchPlaceAndNote(place, patch);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async shareMap(mapId: string, isPublic: boolean, shareScope: ShareScope) {
      return wrap(async () => {
        await patchMap(ownerId, mapId, { isPublic, shareScope, updatedAt: nowIso() });
        return reload(mapId);
      });
    },

    async deletePlace(placeId: string) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        if (placeOnMap(snapshot, placeId).linked) await unlinkPlaceRow(snapshot.map.id, placeId);
        else await deletePlaceRow(placeId);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async shareNotesOnTrip(placeId: string, share: boolean) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        await shareTripNotes(snapshot.map.id, placeId, share);
        return reload(snapshot.map.id);
      });
    },

    async shareMyNote(placeId: string, share: boolean) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        await saveMyNote(placeId, placeOnMap(snapshot, placeId).personalNotes, share);
        return reload(snapshot.map.id);
      });
    },

    async addSavedPlaces(placeIds: string[]) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        await linkPlaceRows(snapshot.map.id, placeIds);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async markVisited(placeId: string, input: MarkVisitedInput) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const place = placeOnMap(snapshot, placeId);
        await patchPlaceAndNote(place, buildVisitedPatch(place, input));
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async upsertTripDay(
      mapId: string,
      input: { dayNumber: number; date?: string | null; title?: string | null; notes?: string | null },
    ) {
      return wrap(async () => {
        const snapshot = getSnapshot() ?? (await reload(mapId));
        const existing = snapshot.days.find((day) => day.dayNumber === input.dayNumber) ?? null;
        const day = buildTripDay(existing, existing?.id ?? Crypto.randomUUID(), mapId, input, snapshot.map.kind);
        if (existing) await patchDay(existing.id, day);
        else await insertDay(day);
        await touchMapUpdated(mapId, ownerId);
        return reload(mapId);
      });
    },

    async deleteTripDay(dayId: string) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        if (!snapshot.days.some((day) => day.id === dayId)) throw new DomainError("NOT_FOUND", "Trip day not found.");
        await deleteDayRow(dayId);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async addItineraryStop(
      dayId: string,
      placeId: string,
      input?: { timeLabel?: string | null; notes?: string | null; confirmDuplicate?: boolean },
    ) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const day = snapshot.days.find((item) => item.id === dayId);
        if (!day) throw new DomainError("NOT_FOUND", "Trip day not found.");
        const place = placeOnMap(snapshot, placeId);
        assertStopOnMap(place, snapshot.map.id);
        const stops = snapshot.stops.filter((stop) => stop.dayId === dayId).sort((a, b) => a.sortOrder - b.sortOrder);
        duplicateStopWarning(stops, placeId, input?.confirmDuplicate);
        const stop = buildItineraryStop(Crypto.randomUUID(), dayId, placeId, stops.length, input ?? {});
        await insertStop(stop);
        const ordered = [...stops.map((item) => item.id), stop.id];
        await setStopOrder(dayId, ordered);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async removeItineraryStop(stopId: string) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const stop = snapshot.stops.find((item) => item.id === stopId);
        if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
        await deleteStopRow(stopId);
        const remaining = snapshot.stops
          .filter((item) => item.dayId === stop.dayId && item.id !== stopId)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => item.id);
        await setStopOrder(stop.dayId, remaining);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async updateStopPlan(
      stopId: string,
      patch: {
        timeLabel?: string | null;
        plannedStart?: string | null;
        travelMode?: ItineraryStopRecord["travelMode"];
        locked?: boolean;
      },
    ) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        if (!snapshot.stops.some((stop) => stop.id === stopId)) throw new DomainError("NOT_FOUND", "Stop not found.");
        await patchStop(stopId, patch);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async reorderItineraryStops(dayId: string, orderedStopIds: string[]) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const current = snapshot.stops.filter((stop) => stop.dayId === dayId).map((stop) => stop.id);
        assertReorderStops(current, orderedStopIds);
        await setStopOrder(dayId, orderedStopIds);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async moveStopToDay(stopId: string, targetDayId: string, confirmDuplicate = false) {
      return wrap(async () => {
        const snapshot = getSnapshot();
        if (!snapshot) throw new DomainError("NOT_FOUND", "Map not loaded.");
        const stop = snapshot.stops.find((item) => item.id === stopId);
        if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
        const targetDay = snapshot.days.find((day) => day.id === targetDayId);
        if (!targetDay) throw new DomainError("NOT_FOUND", "Trip day not found.");
        if (stop.dayId === targetDayId) return reload(snapshot.map.id);
        const targetStops = snapshot.stops.filter((item) => item.dayId === targetDayId);
        if (targetStops.some((item) => item.placeId === stop.placeId) && !confirmDuplicate) {
          throw new DomainError("CONFIRM", "That place is already on that day. Move it anyway only if you mean to.");
        }
        await deleteStopRow(stopId);
        const nextStop = { ...stop, dayId: targetDayId, sortOrder: targetStops.length };
        await insertStop(nextStop);
        const remaining = snapshot.stops
          .filter((item) => item.dayId === stop.dayId && item.id !== stopId)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => item.id);
        await setStopOrder(stop.dayId, remaining);
        await setStopOrder(targetDayId, [...targetStops.map((item) => item.id), nextStop.id]);
        await touchMapUpdated(snapshot.map.id, ownerId);
        return reload(snapshot.map.id);
      });
    },

    async listMaps(): Promise<ClientMap[]> {
      return listOwnedMaps(ownerId);
    },
  };
}

export type AtlasMutations = ReturnType<typeof createAtlasMutations>;