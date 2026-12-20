import { DomainError } from "./errors";
import {
  assertCoord,
  assertDateOrder,
  assertMapKind,
  cleanColor,
  cleanDate,
  cleanEmoji,
  cleanOptionalText,
  cleanTags,
  nowIso,
  requireText,
  slugify,
  todayIso,
} from "./text";
import type { PlaceComposition } from "../places/composition-types";
import type {
  ClientMap,
  ItineraryStopRecord,
  ListRecord,
  MapKind,
  MapRecord,
  PlaceRecord,
  TripDayRecord,
} from "./types";
import { normalizeIconSlug, toPriceLevel } from "../places/tag-utils";

export type AddPlaceInput = {
  listId: string;
  name: string;
  lat: number;
  lng: number;
  address?: string | null;
  googlePlaceId?: string | null;
  icon?: string | null;
  tags?: string[];
  researchNotes?: string | null;
  personalNotes?: string | null;
  priceLevel?: number | null;
};

export type UpdatePlaceInput = {
  listId?: string;
  name?: string;
  personalNotes?: string | null;
  researchNotes?: string | null;
  tags?: string[];
  icon?: string | null;
  isFavorite?: boolean;
  composition?: PlaceComposition | null;
};

export type CreateMapInput = {
  title: string;
  kind: MapKind;
  destination?: string | null;
  description?: string | null;
  centerLat?: number;
  centerLng?: number;
  coverEmoji?: string | null;
};

export type UpdateMapInput = {
  title?: string;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

export type CreateListInput = {
  mapId: string;
  name: string;
  emoji: string;
  color: string;
  description?: string | null;
  sortOrder: number;
};

export type MarkVisitedInput = {
  visited: boolean;
  visitedOn?: string | null;
  personalNotes?: string | null;
  isFavorite?: boolean;
};

export function buildNewMap(ownerId: string, id: string, input: CreateMapInput): MapRecord {
  assertMapKind(input.kind);
  const title = requireText(input.title, 80, "Title");
  const lat = input.centerLat ?? 0;
  const lng = input.centerLng ?? 0;
  if (input.centerLat != null || input.centerLng != null) assertCoord(lat, lng);
  const stamp = nowIso();
  return {
    id,
    ownerId,
    title,
    slug: slugify(title),
    kind: input.kind,
    destination: cleanOptionalText(input.destination, 80, "Destination"),
    description: cleanOptionalText(input.description, 500, "Description"),
    startDate: null,
    endDate: null,
    coverEmoji: cleanEmoji(input.coverEmoji, input.kind === "trip" ? "luggage" : "neighborhood"),
    isPublic: false,
    shareScope: "all",
    centerLat: lat,
    centerLng: lng,
    countryCode: null,
    tripBrief: {},
    planSettings: {},
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function buildMapPatch(current: ClientMap, input: UpdateMapInput): Partial<MapRecord> {
  const title = input.title == null ? current.title : requireText(input.title, 80, "Title");
  const startDate = input.startDate === undefined ? current.startDate : cleanDate(input.startDate, "Start date");
  const endDate = input.endDate === undefined ? current.endDate : cleanDate(input.endDate, "End date");
  assertDateOrder(startDate, endDate);
  return {
    title,
    destination:
      input.destination === undefined ? current.destination : cleanOptionalText(input.destination, 80, "Destination"),
    description:
      input.description === undefined ? current.description : cleanOptionalText(input.description, 500, "Description"),
    startDate,
    endDate,
    updatedAt: nowIso(),
  };
}

export function buildNewList(id: string, input: CreateListInput): ListRecord {
  return {
    id,
    mapId: input.mapId,
    name: requireText(input.name, 40, "List name"),
    emoji: cleanEmoji(input.emoji, "pin"),
    color: cleanColor(input.color),
    description: cleanOptionalText(input.description, 240, "Description"),
    sortOrder: input.sortOrder,
    createdAt: nowIso(),
  };
}

export function buildNewPlace(id: string, mapId: string, ownerId: string, input: AddPlaceInput): PlaceRecord {
  const name = requireText(input.name, 120, "Place name");
  assertCoord(input.lat, input.lng);
  const stamp = nowIso();
  return {
    id,
    mapId,
    listId: input.listId,
    googlePlaceId: cleanOptionalText(input.googlePlaceId, 200, "Place id"),
    name,
    address: cleanOptionalText(input.address, 200, "Address"),
    lat: input.lat,
    lng: input.lng,
    rating: null,
    userRatingsTotal: null,
    priceLevel: input.priceLevel == null ? null : toPriceLevel(input.priceLevel),
    weekdayHours: [],
    openNow: null,
    website: null,
    phone: null,
    googleMapsUrl: null,
    researchNotes: cleanOptionalText(input.researchNotes, 4000, "Research notes"),
    personalNotes: cleanOptionalText(input.personalNotes, 4000, "Personal notes"),
    icon: normalizeIconSlug(input.icon),
    tags: cleanTags(input.tags),
    visited: false,
    visitedOn: null,
    isFavorite: false,
    addedBy: ownerId,
    photoRefs: null,
    composition: null,
    openingPeriods: null,
    hoursFetchedAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function buildPlacePatch(place: PlaceRecord, input: UpdatePlaceInput, nextListId: string): Partial<PlaceRecord> {
  if (input.listId && input.listId !== place.listId) {
    // Caller must ensure same map.
  }
  return {
    listId: nextListId,
    name: input.name == null ? place.name : requireText(input.name, 120, "Place name"),
    personalNotes:
      input.personalNotes === undefined ? place.personalNotes : cleanOptionalText(input.personalNotes, 4000, "Personal notes"),
    researchNotes:
      input.researchNotes === undefined ? place.researchNotes : cleanOptionalText(input.researchNotes, 4000, "Research notes"),
    tags: input.tags === undefined ? place.tags : cleanTags(input.tags),
    icon: input.icon === undefined ? place.icon : normalizeIconSlug(input.icon),
    isFavorite: input.isFavorite === undefined ? place.isFavorite : input.isFavorite,
    composition: input.composition === undefined ? place.composition : input.composition,
    updatedAt: nowIso(),
  };
}

export function buildVisitedPatch(place: PlaceRecord, input: MarkVisitedInput): Partial<PlaceRecord> {
  const visitedOn =
    input.visitedOn === undefined
      ? input.visited
        ? place.visitedOn ?? todayIso()
        : place.visitedOn
      : cleanDate(input.visitedOn, "Visit date");
  return {
    visited: input.visited,
    visitedOn: input.visited ? visitedOn : null,
    personalNotes:
      input.personalNotes === undefined
        ? place.personalNotes
        : cleanOptionalText(input.personalNotes, 4000, "Personal notes"),
    isFavorite: input.isFavorite === undefined ? place.isFavorite : input.isFavorite,
    updatedAt: nowIso(),
  };
}

export function assertSameMapList(place: PlaceRecord, list: ListRecord): void {
  if (list.mapId !== place.mapId) {
    throw new DomainError("INVALID", "Move the place to a list on the same map.");
  }
}

export function buildTripDay(
  existing: TripDayRecord | null,
  id: string,
  mapId: string,
  input: { dayNumber: number; date?: string | null; title?: string | null; notes?: string | null },
  mapKind: MapKind,
): TripDayRecord {
  if (mapKind !== "trip") {
    throw new DomainError("INVALID", "Day itineraries belong to trip maps.");
  }
  if (!Number.isInteger(input.dayNumber) || input.dayNumber < 1 || input.dayNumber > 60) {
    throw new DomainError("INVALID", "Day number must be a whole number from 1 to 60.");
  }
  const date = input.date === undefined ? existing?.date ?? null : cleanDate(input.date, "Date");
  const title = input.title === undefined ? existing?.title ?? null : cleanOptionalText(input.title, 80, "Day title");
  const notes = input.notes === undefined ? existing?.notes ?? null : cleanOptionalText(input.notes, 1000, "Day notes");
  if (existing) {
    return { ...existing, date, title, notes };
  }
  return {
    id,
    mapId,
    dayNumber: input.dayNumber,
    date,
    title,
    notes,
    baseName: null,
    basePlaceId: null,
    baseLat: null,
    baseLng: null,
    dayStart: null,
    dayEnd: null,
  };
}

export function buildItineraryStop(
  id: string,
  dayId: string,
  placeId: string,
  sortOrder: number,
  input: { timeLabel?: string | null; notes?: string | null },
): ItineraryStopRecord {
  return {
    id,
    dayId,
    placeId,
    sortOrder,
    timeLabel: cleanOptionalText(input.timeLabel, 40, "Time"),
    notes: cleanOptionalText(input.notes, 500, "Stop notes"),
    locked: false,
    durationMin: null,
    slot: null,
    plannedStart: null,
    travelFromPrevMin: null,
    travelMode: null,
    source: "manual",
    hoursStatus: null,
  };
}

export function assertReorderStops(currentIds: string[], orderedIds: string[]): void {
  const current = new Set(currentIds);
  const incoming = new Set(orderedIds);
  if (current.size !== incoming.size || [...current].some((id) => !incoming.has(id))) {
    throw new DomainError("INVALID", "Reorder must include every stop on that day, once.");
  }
}

export function assertStopOnMap(place: PlaceRecord, mapId: string): void {
  if (place.mapId !== mapId) {
    throw new DomainError("INVALID", "That place is not on this map.");
  }
}

export function duplicateStopWarning(
  stops: ItineraryStopRecord[],
  placeId: string,
  confirmDuplicate?: boolean,
): void {
  if (stops.some((stop) => stop.placeId === placeId) && !confirmDuplicate) {
    throw new DomainError("CONFIRM", "That place is already on this day. Add it again only if you mean to.");
  }
}