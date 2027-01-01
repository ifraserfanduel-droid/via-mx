import "server-only";

import { withPersonNotes } from "@via-mx/shared/domain/place-notes";
import { isLinkedList, savedNearTrip, withTripPlaces, type KeptPlace, type SavedPlace } from "@via-mx/shared/domain/trip-places";
import { gatherEverywhere } from "@via-mx/shared/domain/filing";

import { randomUUID } from "node:crypto";

import { generateApiKey } from "@/lib/auth/api-key";
import { collaboratorCounts, memberRole, sharedMapIds, touchSharedMap, writeSharedMap } from "@/lib/collab/service";
import { DomainError } from "@/lib/domain/errors";
import { fileOnTrip, linkedPlaces, placesToPlan } from "@/lib/domain/trip-places";
import type { AtlasRepository, MapPatch } from "@/lib/domain/repository";
import {
  assertCoord,
  assertDateOrder,
  cleanColor,
  cleanDate,
  cleanEmoji,
  cleanOptionalText,
  nowIso,
  requireText,
  slugify,
  todayIso,
} from "@/lib/domain/text";
import {
  derivedDietaryTags,
  dietaryTagsFromNotes,
  tagsFromSignals,
  validateCompositionSlices,
  type PlaceComposition,
  type PlaceServiceSignals,
} from "@/lib/places/composition";
import { countryFromLatLng } from "@/lib/places/locale";
import { blankDayFields, blankPlaceHours, blankStopFields } from "@/lib/plan/records";
import { applyPlanSetup, type PlanSetupInput } from "@/lib/plan/setup";
import { refreshPlanLegs } from "@/lib/plan/legs";
import { attachSources } from "@/lib/sources/save";
import { friendLabel } from "@/lib/sources/link";
import { samePlaceName } from "@/lib/sources/policy";
import type { SourceDraft } from "@/lib/domain/types";
import { mergePlaceTags, normalizeIcon, normalizeTags, toPriceLevel } from "@/lib/places/taxonomy";
import type {
  ApiKeyPublic,
  AtlasBundle,
  AtlasSnapshot,
  ClientMap,
  ItineraryDayView,
  ItineraryStopRecord,
  ListRecord,
  MapKind,
  MapRecord,
  OwnerStats,
  PlacePhotoRef,
  PlaceNoteRecord,
  PlaceRecord,
  PlaceSearchResult,
  PublicAtlas,
  ShareScope,
  TravelMode,
  TripBrief,
  VisitedPlaceView,
} from "@/lib/domain/types";
import { geocodeQuery, lookupExternalPlace } from "@/lib/google/places";
import { allowBackgroundCall } from "@/lib/places/allowance";
import { googleDirectionsUrl } from "@/lib/maps/route";

export interface CreateMapInput {
  title: string;
  kind: MapKind;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  centerLat?: number | null;
  centerLng?: number | null;
  coverEmoji?: string | null;
  tripBrief?: TripBrief | null;
  isEverywhere?: boolean;
}

export interface UpdateMapInput {
  title?: string;
  kind?: MapKind;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  centerLat?: number | null;
  centerLng?: number | null;
  coverEmoji?: string | null;
}

export interface AddPlaceInput {
  listId: string;
  googlePlaceId?: string | null;
  name?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  rating?: number | null;
  userRatingsTotal?: number | null;
  priceLevel?: string | number | null;
  weekdayHours?: string[];
  openNow?: boolean | null;
  website?: string | null;
  phone?: string | null;
  googleMapsUrl?: string | null;
  researchNotes?: string | null;
  personalNotes?: string | null;
  icon?: string | null;
  tags?: string[];
  forMembers?: string[];
  primaryType?: string | null;
  servesBeer?: boolean;
  servesWine?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  servesBrunch?: boolean;
  servesVegetarianFood?: boolean;
  servesCocktails?: boolean;
  photoRefs?: PlacePhotoRef[] | null;
  sources?: SourceDraft[] | null;
  composition?: PlaceComposition | null;
}

export interface UpdatePlaceInput {
  listId?: string;
  name?: string;
  address?: string | null;
  researchNotes?: string | null;
  personalNotes?: string | null;
  tags?: string[];
  forMembers?: string[];
  icon?: string | null;
  rating?: number | null;
  userRatingsTotal?: number | null;
  priceLevel?: string | number | null;
  weekdayHours?: string[];
  website?: string | null;
  phone?: string | null;
  composition?: PlaceComposition | null;
}

function toClientMap(map: MapRecord): ClientMap {
  return {
    id: map.id,
    title: map.title,
    slug: map.slug,
    kind: map.kind,
    destination: map.destination,
    description: map.description,
    startDate: map.startDate,
    endDate: map.endDate,
    coverEmoji: map.coverEmoji,
    isPublic: map.isPublic,
    shareScope: map.shareScope,
    centerLat: map.centerLat,
    centerLng: map.centerLng,
    countryCode: map.countryCode,
    tripBrief: map.tripBrief ?? {},
    planSettings: map.planSettings ?? {},
    isEverywhere: map.isEverywhere ?? false,
    createdAt: map.createdAt,
    updatedAt: map.updatedAt,
  };
}

const MOST_LINKED = 200;

type MapAccess = "read" | "edit" | "owner";

async function requireMap(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
  access: MapAccess = "read",
): Promise<MapRecord> {
  const owned = await repo.getMapForOwner(ownerId, mapId);
  if (owned) return owned;
  const role = await memberRole(ownerId, mapId);
  if (!role) throw new DomainError("NOT_FOUND", "Map not found.");
  if (access === "owner") throw new DomainError("FORBIDDEN", "Only the host can change this.");
  if (access === "edit" && role === "viewer") {
    throw new DomainError("FORBIDDEN", "You can view this trip, not edit it.");
  }
  const map = await repo.getMapById(mapId);
  if (!map) throw new DomainError("NOT_FOUND", "Map not found.");
  return map;
}

async function requireList(repo: AtlasRepository, ownerId: string, listId: string, access: MapAccess = "read") {
  if (isLinkedList(listId)) throw new DomainError("INVALID", "This list only shows places from a city. Create a list with that name on the trip, then use its id.");
  const list = await repo.getList(listId);
  if (!list) throw new DomainError("NOT_FOUND", "List not found.");
  const map = await requireMap(repo, ownerId, list.mapId, access);
  return { list, map };
}

async function requirePlace(repo: AtlasRepository, ownerId: string, placeId: string, access: MapAccess = "read") {
  const place = await repo.getPlace(placeId);
  if (!place) throw new DomainError("NOT_FOUND", "Place not found.");
  try {
    return { place, map: await requireMap(repo, ownerId, place.mapId, access) };
  } catch (error) {
    // Someone else's city stays closed, but one of their places can be on a trip this person is on.
    const shared = await repo.placeOnSharedTrip(placeId);
    const map = shared && (await repo.getMapById(shared.place.mapId));
    if (!shared || !map) throw error;
    if (access !== "read") {
      throw new DomainError("FORBIDDEN", "This place belongs to someone else on the trip, so only they can change or delete it. It can be taken off the trip.");
    }
    return { place: { ...shared.place, linked: { mine: false, shareNotes: shared.shareNotes } }, map };
  }
}

async function requireDay(repo: AtlasRepository, ownerId: string, dayId: string, access: MapAccess = "read") {
  const day = await repo.getDay(dayId);
  if (!day) throw new DomainError("NOT_FOUND", "Trip day not found.");
  const map = await requireMap(repo, ownerId, day.mapId, access);
  return { day, map };
}

async function touchMap(repo: AtlasRepository, ownerId: string, mapId: string) {
  const updated = await repo.patchMap(ownerId, mapId, { updatedAt: nowIso() });
  if (!updated) await touchSharedMap(mapId);
}

async function applyMapPatch(repo: AtlasRepository, ownerId: string, mapId: string, patch: MapPatch): Promise<MapRecord> {
  const updated = await repo.patchMap(ownerId, mapId, patch);
  if (updated) return updated;
  await writeSharedMap(mapId, patch);
  const fresh = await repo.getMapById(mapId);
  if (!fresh) throw new DomainError("NOT_FOUND", "Map not found.");
  return fresh;
}

function assertKind(kind: string): asserts kind is MapKind {
  if (kind !== "trip" && kind !== "hometown") {
    throw new DomainError("INVALID", "Map kind must be trip or hometown.");
  }
}

async function uniqueSlug(repo: AtlasRepository, title: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = slugify(title);
    if (!(await repo.slugTaken(slug))) return slug;
  }
  return `${slugify(title)}-${randomUUID().slice(0, 8)}`;
}

export async function listOwnedMaps(repo: AtlasRepository, ownerId: string): Promise<ClientMap[]> {
  const owned = await repo.listMaps(ownerId);
  const extras: MapRecord[] = [];
  for (const id of await sharedMapIds(ownerId)) {
    if (owned.some((map) => map.id === id)) continue;
    const map = await repo.getMapById(id);
    if (map) extras.push(map);
  }
  const maps = [...owned, ...extras];
  const counts = await collaboratorCounts(maps.map((map) => map.id));
  const roles = new Map<string, "editor" | "viewer" | "owner">();
  for (const map of extras) {
    const role = await memberRole(ownerId, map.id);
    if (role) roles.set(map.id, role);
  }
  return maps
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((map) => ({
      ...toClientMap(map),
      accessRole: map.ownerId === ownerId ? ("owner" as const) : (roles.get(map.id) ?? "editor"),
      memberCount: (counts[map.id] ?? 0) + 1,
    }));
}

export async function loadOwnerStats(repo: AtlasRepository, ownerId: string): Promise<OwnerStats> {
  const maps = (await repo.listMaps(ownerId)).filter((map) => !map.isEverywhere);
  const places = await repo.placesForOwner(ownerId);
  const cities = new Set(
    maps.map((map) => (map.destination?.trim() || map.title.trim()).toLowerCase()).filter(Boolean),
  );
  return {
    maps: maps.length,
    cities: cities.size,
    places: places.length,
    visited: places.filter((place) => place.visited).length,
    favorites: places.filter((place) => place.isFavorite).length,
  };
}

export async function loadSnapshot(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
): Promise<AtlasSnapshot> {
  const map = await requireMap(repo, ownerId, mapId);
  return snapshotFor(repo, map, ownerId);
}

/** Recorded notes this person may read: research is for everyone, personal is for its writer. */
function notesFor(notes: PlaceNoteRecord[], userId: string, ownerId: string): PlaceNoteRecord[] {
  return notes.filter((note) => note.kind === "research" || (note.addedBy ?? ownerId) === userId);
}

/** What a person sees when they open a map. Everywhere also shows the places on all their other maps. */
export async function loadView(repo: AtlasRepository, ownerId: string, mapId: string): Promise<AtlasSnapshot> {
  const snapshot = await loadSnapshot(repo, ownerId, mapId);
  if (!snapshot.map.isEverywhere) return snapshot;
  const others = (await repo.listMaps(ownerId)).filter((map) => map.id !== mapId);
  const personNotes = await repo.personNotes(others.map((map) => map.id), ownerId);
  const contents = others.map(async (map) => {
    const [lists, places, sources, notes, noteLinks] = await Promise.all([
      repo.listsForMap(map.id),
      repo.placesForMap(map.id),
      repo.sourcesForMap(map.id),
      repo.notesForMap(map.id),
      repo.noteLinksForMap(map.id),
    ]);
    return { map: toClientMap(map), lists, places: withPersonNotes(places, personNotes), sources, notes: notesFor(notes, ownerId, map.ownerId), noteLinks };
  });
  return gatherEverywhere(snapshot, await Promise.all(contents));
}

export async function loadBundle(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
): Promise<AtlasBundle> {
  const [snapshot, maps, stats] = await Promise.all([
    loadView(repo, ownerId, mapId),
    listOwnedMaps(repo, ownerId),
    loadOwnerStats(repo, ownerId),
  ]);
  return { snapshot, maps, stats };
}

async function snapshotFor(repo: AtlasRepository, map: MapRecord, userId: string): Promise<AtlasSnapshot> {
  const [all, personNotes, legs, pendingProposal, linked] = await Promise.all([
    mapContent(repo, map),
    repo.personNotes([map.id], userId),
    repo.legsForMap(map.id),
    repo.pendingProposal(map.id),
    linkedPlaces(repo, map),
  ]);
  const content = { ...all, places: withPersonNotes(all.places, personNotes), notes: notesFor(all.notes, userId, map.ownerId) };
  // Your own linked places keep the links and notes saved with them in your city.
  const mine = await repo.provenanceForPlaces((linked ?? []).filter((item) => item.mine).map((item) => item.place.id));
  const sources = [...content.sources, ...mine.sources];
  // The city is theirs, but someone else who can edit it may have written a note of their own there.
  const notes = [...content.notes, ...notesFor(mine.notes, userId, userId)];
  const seen = new Set(notes.map((note) => note.id));
  const noteLinks = [...content.noteLinks, ...mine.noteLinks].filter((link) => seen.has(link.noteId));
  return withTripPlaces({ ...content, sources, notes, noteLinks, legs, pendingProposal }, linked);
}

/** Your saved places near a trip that it doesn't use yet. */
export async function savedPlacesForTrip(repo: AtlasRepository, ownerId: string, mapId: string): Promise<SavedPlace[]> {
  const trip = await loadSnapshot(repo, ownerId, mapId);
  if (!trip.linksPlaces) return [];
  const cities = (await repo.listMaps(ownerId)).filter((map) => map.kind === "hometown");
  const contents = cities.map(async (map) => {
    const [lists, places] = await Promise.all([repo.listsForMap(map.id), repo.placesForMap(map.id)]);
    return { map: toClientMap(map), lists, places };
  });
  return savedNearTrip(trip, await Promise.all(contents));
}

export async function addSavedPlacesToTrip(repo: AtlasRepository, ownerId: string, mapId: string, placeIds: string[]): Promise<void> {
  const map = await requireMap(repo, ownerId, mapId, "edit");
  if (map.kind !== "trip") throw new DomainError("INVALID", "Saved places can only be added to a trip.");
  const chosen = [...new Set(placeIds)];
  if (chosen.length === 0 || chosen.length > MOST_LINKED) throw new DomainError("INVALID", `Choose between 1 and ${MOST_LINKED} places.`);
  await repo.linkPlaces(map.id, chosen);
  await touchMap(repo, ownerId, map.id);
}

export async function takePlaceOffTrip(repo: AtlasRepository, ownerId: string, mapId: string, placeId: string): Promise<void> {
  const map = await requireMap(repo, ownerId, mapId, "edit");
  if (!(await repo.unlinkPlace(map.id, placeId))) throw new DomainError("NOT_FOUND", "That place is no longer on this trip.");
  await touchMap(repo, ownerId, map.id);
}

/** Files places just added to a map, when that map is the person's own trip. */
export async function fileAddedPlaces(repo: AtlasRepository, ownerId: string, mapId: string, placeIds: string[]) {
  return fileOnTrip(repo, await requireMap(repo, ownerId, mapId), placeIds);
}

/** Saves someone else's place from a trip to your own city, or Everywhere if you have none there. */
export async function keepPlaceFromTrip(repo: AtlasRepository, ownerId: string, mapId: string, placeId: string): Promise<KeptPlace> {
  const map = await requireMap(repo, ownerId, mapId);
  return repo.keepTripPlace(map.id, placeId);
}

export async function shareNotesOnTrip(repo: AtlasRepository, ownerId: string, mapId: string, placeId: string, share: boolean): Promise<void> {
  const map = await requireMap(repo, ownerId, mapId);
  if (!(await repo.shareTripNotes(map.id, placeId, share))) throw new DomainError("NOT_FOUND", "That place is no longer on this trip.");
}

/** Shows or hides your own note to the other people on a map. */
export async function shareMyNote(repo: AtlasRepository, userId: string, placeId: string, share: boolean): Promise<void> {
  const { place } = await requirePlace(repo, userId, placeId);
  const mine = (await repo.personNotes([place.mapId], userId)).find((note) => note.mine && note.placeId === placeId);
  if (!mine) throw new DomainError("NOT_FOUND", "Write a note first, then you can show it.");
  await repo.setPersonNote(placeId, userId, mine.body, share);
}

/** One place with the reader's own note, and the recorded notes they may see. */
export async function notesOnPlace(repo: AtlasRepository, userId: string, place: PlaceRecord): Promise<{ place: PlaceRecord; notes: PlaceNoteRecord[] }> {
  const [map, personNotes, notes] = await Promise.all([repo.getMapById(place.mapId), repo.personNotes([place.mapId], userId), repo.notesForMap(place.mapId)]);
  const seen = notesFor(notes, userId, map?.ownerId ?? userId).filter((note) => note.placeId === place.id);
  return { place: withPersonNotes([place], personNotes)[0], notes: seen };
}

/** Saves your note where only you can read it. Gives what still has to be saved on the place by an older database. */
async function saveOwnNote(repo: AtlasRepository, userId: string, placeId: string, raw: string | null | undefined): Promise<Pick<PlaceRecord, "personalNotes"> | object> {
  if (raw === undefined) return {};
  const body = cleanOptionalText(raw, 4000, "Personal notes");
  return (await repo.setPersonNote(placeId, userId, body)) ? {} : { personalNotes: body };
}

/** Everything but route legs and the draft plan, which signed-out visitors may not read. */
async function mapContent(
  repo: AtlasRepository,
  map: MapRecord,
): Promise<Omit<AtlasSnapshot, "legs" | "pendingProposal">> {
  const [lists, places, days, stops, sources, notes, noteLinks] = await Promise.all([
    repo.listsForMap(map.id),
    repo.placesForMap(map.id),
    repo.daysForMap(map.id),
    repo.stopsForMap(map.id),
    repo.sourcesForMap(map.id),
    repo.notesForMap(map.id),
    repo.noteLinksForMap(map.id),
  ]);
  return {
    map: toClientMap(map),
    lists: lists.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    places,
    days: days.sort((a, b) => a.dayNumber - b.dayNumber),
    stops: stops.sort((a, b) => a.sortOrder - b.sortOrder),
    sources,
    notes,
    noteLinks,
  };
}

export async function loadPublicAtlas(repo: AtlasRepository, slug: string): Promise<PublicAtlas | null> {
  const map = await repo.getMapBySlug(slug);
  if (!map?.isPublic) return null;
  const [content, linked] = await Promise.all([mapContent(repo, map), linkedPlaces(repo, map)]);
  const snapshot = withTripPlaces(content, linked);
  const shown = map.shareScope === "visited" ? snapshot.places.filter((place) => place.visited) : snapshot.places;
  const places = shown.map((place) => ({ ...place, personalNotes: null }));
  const visibleIds = new Set(places.map((place) => place.id));
  const listIds = new Set(places.map((place) => place.listId));
  return {
    map: snapshot.map,
    lists: snapshot.lists.filter((list) => listIds.has(list.id)),
    places,
    days: snapshot.days,
    stops: snapshot.stops.filter((stop) => visibleIds.has(stop.placeId)),
    sources: snapshot.sources
      .filter((source) => visibleIds.has(source.placeId))
      .map((source) =>
        source.sourceType === "friend"
          ? {
              ...source,
              url: null,
              canonicalUrl: null,
              authorHandle: null,
              authorName: friendLabel(source.authorName),
              snippet: null,
              metadata: {},
            }
          : source,
      ),
    notes: snapshot.notes.filter((note) => note.kind === "research" && visibleIds.has(note.placeId)),
    noteLinks: snapshot.noteLinks,
  };
}

export async function createMap(
  repo: AtlasRepository,
  ownerId: string,
  input: CreateMapInput,
): Promise<MapRecord> {
  assertKind(input.kind);
  const title = requireText(input.title, 80, "Title");
  const startDate = cleanDate(input.startDate, "Start date");
  const endDate = cleanDate(input.endDate, "End date");
  assertDateOrder(startDate, endDate);
  const destination = cleanOptionalText(input.destination, 80, "Destination");
  let lat = input.centerLat ?? 0;
  let lng = input.centerLng ?? 0;
  if (input.centerLat != null || input.centerLng != null) {
    assertCoord(lat, lng);
  } else {
    const point = await geocodeQuery(destination || title);
    if (point) {
      lat = point.lat;
      lng = point.lng;
    }
  }
  const stamp = nowIso();
  const map: MapRecord = {
    id: randomUUID(),
    ownerId,
    title,
    slug: await uniqueSlug(repo, title),
    kind: input.kind,
    destination,
    description: cleanOptionalText(input.description, 500, "Description"),
    startDate,
    endDate,
    coverEmoji: cleanEmoji(input.coverEmoji, input.kind === "trip" ? "luggage" : "neighborhood"),
    isPublic: false,
    shareScope: "all",
    centerLat: lat,
    centerLng: lng,
    countryCode: countryFromLatLng(lat, lng),
    tripBrief: input.tripBrief ?? {},
    planSettings: {},
    isEverywhere: input.isEverywhere ?? false,
    createdAt: stamp,
    updatedAt: stamp,
  };
  await repo.insertMap(map);
  return map;
}

export async function updateMap(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
  input: UpdateMapInput,
): Promise<ClientMap> {
  const current = await requireMap(repo, ownerId, mapId, "owner");
  const kind = input.kind ?? current.kind;
  assertKind(kind);
  const title = input.title == null ? current.title : requireText(input.title, 80, "Title");
  const startDate = input.startDate === undefined ? current.startDate : cleanDate(input.startDate, "Start date");
  const endDate = input.endDate === undefined ? current.endDate : cleanDate(input.endDate, "End date");
  assertDateOrder(startDate, endDate);
  const centerLat = input.centerLat === undefined ? current.centerLat : input.centerLat ?? current.centerLat;
  const centerLng = input.centerLng === undefined ? current.centerLng : input.centerLng ?? current.centerLng;
  if (input.centerLat != null || input.centerLng != null) assertCoord(centerLat, centerLng);
  const updated = await repo.patchMap(ownerId, mapId, {
    title,
    kind,
    destination:
      input.destination === undefined
        ? current.destination
        : cleanOptionalText(input.destination, 80, "Destination"),
    description:
      input.description === undefined
        ? current.description
        : cleanOptionalText(input.description, 500, "Description"),
    startDate,
    endDate,
    coverEmoji: input.coverEmoji === undefined ? current.coverEmoji : cleanEmoji(input.coverEmoji, current.coverEmoji),
    centerLat,
    centerLng,
    countryCode: countryFromLatLng(centerLat, centerLng),
    updatedAt: nowIso(),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "Map not found.");
  return toClientMap(updated);
}

export async function saveMapRoute(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
  input: {
    title: string;
    destination: string | null;
    startDate?: string | null;
    endDate?: string | null;
    centerLat?: number | null;
    centerLng?: number | null;
    coverEmoji?: string | null;
    tripBrief: TripBrief;
  },
): Promise<ClientMap> {
  const current = await requireMap(repo, ownerId, mapId, "edit");
  const startDate = input.startDate === undefined ? current.startDate : cleanDate(input.startDate, "Start date");
  const endDate = input.endDate === undefined ? current.endDate : cleanDate(input.endDate, "End date");
  assertDateOrder(startDate, endDate);
  const centerLat = input.centerLat ?? current.centerLat;
  const centerLng = input.centerLng ?? current.centerLng;
  if (input.centerLat != null || input.centerLng != null) assertCoord(centerLat, centerLng);
  const updated = await applyMapPatch(repo, ownerId, mapId, {
    title: requireText(input.title, 80, "Title"),
    destination: cleanOptionalText(input.destination, 80, "Destination"),
    startDate,
    endDate,
    coverEmoji: cleanEmoji(input.coverEmoji, current.coverEmoji),
    centerLat,
    centerLng,
    countryCode: countryFromLatLng(centerLat, centerLng),
    tripBrief: input.tripBrief,
    updatedAt: nowIso(),
  });
  return toClientMap(updated);
}

export async function setMapSharing(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
  input: { isPublic: boolean; shareScope?: ShareScope },
): Promise<ClientMap> {
  const current = await requireMap(repo, ownerId, mapId, "owner");
  const shareScope = input.shareScope ?? current.shareScope;
  if (shareScope !== "all" && shareScope !== "visited") {
    throw new DomainError("INVALID", "Share scope must be all or visited.");
  }
  const updated = await repo.patchMap(ownerId, mapId, {
    isPublic: input.isPublic,
    shareScope,
    updatedAt: nowIso(),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "Map not found.");
  return toClientMap(updated);
}

export async function deleteOwnedMap(repo: AtlasRepository, ownerId: string, mapId: string): Promise<void> {
  await requireMap(repo, ownerId, mapId, "owner");
  const removed = await repo.deleteMap(ownerId, mapId);
  if (!removed) throw new DomainError("NOT_FOUND", "Map not found.");
}

export async function createList(
  repo: AtlasRepository,
  ownerId: string,
  input: { mapId: string; name: string; emoji: string; color: string; description?: string | null },
): Promise<ListRecord> {
  const map = await requireMap(repo, ownerId, input.mapId, "edit");
  const lists = await repo.listsForMap(map.id);
  const list: ListRecord = {
    id: randomUUID(),
    mapId: map.id,
    name: requireText(input.name, 40, "List name"),
    emoji: cleanEmoji(input.emoji, "pin"),
    color: cleanColor(input.color),
    description: cleanOptionalText(input.description, 240, "Description"),
    sortOrder: lists.length,
    createdAt: nowIso(),
  };
  await repo.insertList(list);
  await touchMap(repo, ownerId, map.id);
  return list;
}

export async function updateList(
  repo: AtlasRepository,
  ownerId: string,
  listId: string,
  input: { name?: string; emoji?: string; color?: string; description?: string | null },
): Promise<ListRecord> {
  const { list } = await requireList(repo, ownerId, listId, "edit");
  const updated = await repo.patchList(listId, {
    name: input.name == null ? list.name : requireText(input.name, 40, "List name"),
    emoji: input.emoji == null ? list.emoji : cleanEmoji(input.emoji, list.emoji),
    color: input.color == null ? list.color : cleanColor(input.color),
    description:
      input.description === undefined ? list.description : cleanOptionalText(input.description, 240, "Description"),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "List not found.");
  await touchMap(repo, ownerId, list.mapId);
  return updated;
}

export async function deleteOwnedList(repo: AtlasRepository, ownerId: string, listId: string): Promise<void> {
  const { list } = await requireList(repo, ownerId, listId, "edit");
  const removed = await repo.deleteList(list.id);
  if (!removed) throw new DomainError("NOT_FOUND", "List not found.");
  await touchMap(repo, ownerId, list.mapId);
}

function serviceSignals(input: AddPlaceInput, external: PlaceSearchResult | null): PlaceServiceSignals {
  return {
    primaryType: input.primaryType ?? external?.primaryType,
    types: external?.types,
    servesBeer: input.servesBeer || external?.servesBeer || undefined,
    servesWine: input.servesWine || external?.servesWine || undefined,
    servesBreakfast: input.servesBreakfast || external?.servesBreakfast || undefined,
    servesLunch: input.servesLunch || external?.servesLunch || undefined,
    servesDinner: input.servesDinner || external?.servesDinner || undefined,
    servesBrunch: input.servesBrunch || external?.servesBrunch || undefined,
    servesVegetarianFood: input.servesVegetarianFood || external?.servesVegetarianFood || undefined,
    servesCocktails: input.servesCocktails || external?.servesCocktails || undefined,
  };
}

export async function addPlace(
  repo: AtlasRepository,
  ownerId: string,
  input: AddPlaceInput,
): Promise<PlaceRecord> {
  const { list, map } = await requireList(repo, ownerId, input.listId, "edit");
  let external: PlaceSearchResult | null = null;
  const needsLookup = Boolean(input.googlePlaceId) && (input.name == null || input.lat == null || input.lng == null);
  const needsDietary = Boolean(input.googlePlaceId) && input.servesVegetarianFood === undefined && !input.primaryType;
  const wantsLookup = Boolean(input.googlePlaceId) && (needsLookup || needsDietary);
  const mayLookUp = wantsLookup && (await allowBackgroundCall(ownerId, "enrich"));
  if (needsLookup && !mayLookUp) {
    throw new DomainError("SEARCH_LIMIT", "You've reached this month's limit for adding places by Google ID.");
  }
  if (input.googlePlaceId && mayLookUp) {
    try {
      external = await lookupExternalPlace(input.googlePlaceId);
    } catch (error) {
      if (!needsLookup) {
        external = null;
      } else {
        const message = error instanceof Error ? error.message : "Place lookup failed.";
        throw new DomainError("PLACES", message);
      }
    }
    if (needsLookup && !external) throw new DomainError("NOT_FOUND", "That place could not be found.");
  }
  const name = requireText(input.name ?? external?.name, 120, "Place name");
  const lat = input.lat ?? external?.lat;
  const lng = input.lng ?? external?.lng;
  if (lat == null || lng == null) {
    throw new DomainError("INVALID", "A place needs a latitude and longitude, or a Google place id to look up.");
  }
  assertCoord(lat, lng);
  const stamp = nowIso();
  const place: PlaceRecord = {
    id: randomUUID(),
    mapId: map.id,
    listId: list.id,
    googlePlaceId: input.googlePlaceId ?? external?.googlePlaceId ?? null,
    name,
    address: cleanOptionalText(input.address ?? external?.address, 200, "Address"),
    lat,
    lng,
    rating: input.rating === undefined ? external?.rating ?? null : input.rating,
    userRatingsTotal:
      input.userRatingsTotal === undefined ? external?.userRatingsTotal ?? null : input.userRatingsTotal,
    priceLevel: toPriceLevel(input.priceLevel === undefined ? external?.priceLevel ?? null : input.priceLevel),
    weekdayHours: input.weekdayHours ?? external?.weekdayHours ?? [],
    openNow: input.openNow === undefined ? external?.openNow ?? null : input.openNow,
    website: cleanOptionalText(input.website ?? external?.website, 300, "Website"),
    phone: cleanOptionalText(input.phone ?? external?.phone, 40, "Phone"),
    googleMapsUrl: cleanOptionalText(input.googleMapsUrl ?? external?.googleMapsUrl, 400, "Maps URL"),
    researchNotes: cleanOptionalText(input.researchNotes, 4000, "Research notes"),
    personalNotes: cleanOptionalText(input.personalNotes, 4000, "Personal notes"),
    icon: normalizeIcon(input.icon),
    tags: mergePlaceTags(
      [
        ...(input.tags ?? external?.types ?? []),
        ...tagsFromSignals(serviceSignals(input, external)),
        ...dietaryTagsFromNotes(input.researchNotes, input.personalNotes),
      ],
      input.forMembers,
    ),
    visited: false,
    visitedOn: null,
    isFavorite: false,
    addedBy: ownerId,
    photoRefs: input.photoRefs && input.photoRefs.length > 0 ? input.photoRefs.slice(0, 5) : null,
    composition: input.composition ?? null,
    ...blankPlaceHours(),
    createdAt: stamp,
    updatedAt: stamp,
  };
  await repo.insertPlace(place);
  if (input.sources?.length || (place.googlePlaceId && !place.googlePlaceId.startsWith("demo:"))) {
    await attachSources(repo, place, input.sources ?? [], ownerId, input.researchNotes ? { kind: "research", body: input.researchNotes } : input.personalNotes ? { kind: "personal", body: input.personalNotes } : null);
  } else if (input.researchNotes || input.personalNotes) {
    await attachSources(
      repo,
      place,
      [],
      ownerId,
      {
        kind: input.researchNotes ? "research" : "personal",
        body: input.researchNotes || input.personalNotes || "",
      },
    );
  }
  if (!map.isEverywhere && map.centerLat === 0 && map.centerLng === 0) {
    const moved = await repo.patchMap(ownerId, map.id, {
      centerLat: lat,
      centerLng: lng,
      countryCode: countryFromLatLng(lat, lng),
      updatedAt: stamp,
    });
    if (!moved) await touchSharedMap(map.id, { centerLat: lat, centerLng: lng });
  } else {
    await touchMap(repo, ownerId, map.id);
  }
  return place;
}

export interface SuggestedPlaceInput {
  name: string;
  lat: number;
  lng: number;
  address?: string | null;
  googlePlaceId?: string | null;
  rating?: number | null;
  userRatingsTotal?: number | null;
  researchNotes?: string | null;
  icon?: string | null;
  tags?: string[];
}

export async function addSuggestedPlaces(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
  items: SuggestedPlaceInput[],
): Promise<void> {
  const map = await requireMap(repo, ownerId, mapId, "edit");
  const lists = await repo.listsForMap(map.id);
  let sights = lists.find((list) => list.name === "Sights");
  if (!sights) {
    sights = await createList(repo, ownerId, {
      mapId: map.id,
      name: "Sights",
      emoji: "museum",
      color: "#2a4b7c",
      description: "Must-see ideas for this trip.",
    });
  }
  const existing = await repo.placesForMap(map.id);
  const saved = new Set(existing.map((place) => place.name.toLowerCase()));
  const added: string[] = [];
  for (const item of items) {
    const name = item.name.trim();
    if (!name || saved.has(name.toLowerCase())) continue;
    const place = await addPlace(repo, ownerId, {
      listId: sights.id,
      name,
      lat: item.lat,
      lng: item.lng,
      address: item.address,
      googlePlaceId: item.googlePlaceId,
      rating: item.rating,
      userRatingsTotal: item.userRatingsTotal,
      researchNotes: item.researchNotes,
      icon: item.icon,
      tags: item.tags,
    });
    added.push(place.id);
    saved.add(name.toLowerCase());
  }
  await fileOnTrip(repo, map, added);
}

export async function updatePlace(
  repo: AtlasRepository,
  ownerId: string,
  placeId: string,
  input: UpdatePlaceInput,
): Promise<PlaceRecord> {
  const { place } = await requirePlace(repo, ownerId, placeId, "edit");
  let listId = place.listId;
  if (input.listId && input.listId !== place.listId) {
    const next = await requireList(repo, ownerId, input.listId, "edit");
    if (next.map.id !== place.mapId) {
      throw new DomainError("INVALID", "Move the place to a list on the same map.");
    }
    listId = next.list.id;
  }
  const researchNotes =
    input.researchNotes === undefined
      ? place.researchNotes
      : cleanOptionalText(input.researchNotes, 4000, "Research notes");
  const before = input.personalNotes === undefined ? place.personalNotes : (await notesOnPlace(repo, ownerId, place)).place.personalNotes;
  const personalNotes =
    input.personalNotes === undefined
      ? place.personalNotes
      : cleanOptionalText(input.personalNotes, 4000, "Personal notes");
  const savedNote = await saveOwnNote(repo, ownerId, placeId, input.personalNotes);
  const submitted = input.tags === undefined ? place.tags : input.tags;
  const updated = await repo.patchPlace(placeId, {
    listId,
    name: input.name == null ? place.name : requireText(input.name, 120, "Place name"),
    address: input.address === undefined ? place.address : cleanOptionalText(input.address, 200, "Address"),
    researchNotes,
    ...savedNote,
    icon: input.icon === undefined ? place.icon : normalizeIcon(input.icon),
    tags: mergePlaceTags(
      [
        ...submitted,
        ...derivedDietaryTags({
          tags: submitted,
          researchNotes,
          personalNotes,
          composition: place.composition,
        }),
      ],
      input.forMembers,
    ),
    rating: input.rating === undefined ? place.rating : input.rating,
    userRatingsTotal: input.userRatingsTotal === undefined ? place.userRatingsTotal : input.userRatingsTotal,
    priceLevel: input.priceLevel === undefined ? place.priceLevel : toPriceLevel(input.priceLevel),
    weekdayHours: input.weekdayHours === undefined ? place.weekdayHours : input.weekdayHours,
    website: input.website === undefined ? place.website : cleanOptionalText(input.website, 300, "Website"),
    phone: input.phone === undefined ? place.phone : cleanOptionalText(input.phone, 40, "Phone"),
    ...(input.composition !== undefined
      ? {
          composition: input.composition
            ? {
                slices: validateCompositionSlices(input.composition.slices),
                source: input.composition.source === "ai" ? "ai" : "user",
                ...(input.composition.note ? { note: input.composition.note } : {}),
              }
            : null,
        }
      : {}),
    updatedAt: nowIso(),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "Place not found.");
  await syncColumnNote(repo, place, ownerId, "research", place.researchNotes, researchNotes);
  await syncColumnNote(repo, place, ownerId, "personal", before, personalNotes);
  await touchMap(repo, ownerId, place.mapId);
  return { ...updated, personalNotes };
}

async function syncColumnNote(
  repo: AtlasRepository,
  place: PlaceRecord,
  ownerId: string,
  kind: "research" | "personal",
  previous: string | null,
  next: string | null,
): Promise<void> {
  const before = previous?.trim().slice(0, 2000) ?? "";
  const body = next?.trim().slice(0, 2000) ?? "";
  if (!body || body === before) return;
  const notes = await repo.notesForMap(place.mapId);
  const prior = notes.find((note) => note.placeId === place.id && note.kind === kind && note.body === before);
  const stamp = nowIso();
  if (prior) {
    await repo.patchNote(prior.id, { body, updatedAt: stamp });
    return;
  }
  if (notes.some((note) => note.placeId === place.id && note.body === body)) return;
  await repo.insertNote({
    id: randomUUID(),
    placeId: place.id,
    kind,
    body,
    addedBy: ownerId,
    createdAt: stamp,
    updatedAt: stamp,
  });
}

export async function setPlaceComposition(
  repo: AtlasRepository,
  ownerId: string,
  placeId: string,
  slices: { key: string; weight: number }[],
  note?: string | null,
): Promise<PlaceRecord> {
  const { place } = await requirePlace(repo, ownerId, placeId, "edit");
  const clean = validateCompositionSlices(slices);
  const trimmed = note?.trim().slice(0, 240);
  const updated = await repo.patchPlace(place.id, {
    composition: {
      slices: clean,
      source: "ai",
      ...(trimmed ? { note: trimmed } : {}),
      ...(place.composition?.signals ? { signals: place.composition.signals } : {}),
    },
    updatedAt: nowIso(),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "Place not found.");
  await touchMap(repo, ownerId, place.mapId);
  return updated;
}

/** Re-tag vegan and vegetarian options from notes and stored Google signals. Does not refetch and does not change an ai or user pie. */
export async function backfillDietarySignals(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
): Promise<PlaceRecord[]> {
  await requireMap(repo, ownerId, mapId, "edit");
  const snapshot = await loadSnapshot(repo, ownerId, mapId);
  const changed: PlaceRecord[] = [];
  for (const place of snapshot.places) {
    if (place.linked && !place.linked.mine) continue;
    const extra = derivedDietaryTags(place).filter((tag) => !place.tags.includes(tag));
    if (extra.length === 0) continue;
    const updated = await repo.patchPlace(place.id, {
      tags: mergePlaceTags([...place.tags, ...extra]),
      updatedAt: nowIso(),
    });
    if (updated) changed.push(updated);
  }
  if (changed.length > 0) await touchMap(repo, ownerId, mapId);
  return changed;
}

export async function listPlaces(
  repo: AtlasRepository,
  ownerId: string,
  input: { mapId: string; listId?: string | null; tags?: string[] },
): Promise<PlaceRecord[]> {
  const snapshot = await loadSnapshot(repo, ownerId, input.mapId);
  const tags = normalizeTags(input.tags ?? []);
  return snapshot.places.filter((place) => {
    if (input.listId && place.listId !== input.listId) return false;
    return tags.every((tag) => place.tags.includes(tag));
  });
}

export async function bulkAddPlaces(
  repo: AtlasRepository,
  ownerId: string,
  places: AddPlaceInput[],
): Promise<PlaceRecord[]> {
  if (places.length === 0) throw new DomainError("INVALID", "Add at least one place.");
  if (places.length > 20) throw new DomainError("INVALID", "Add at most 20 places at a time.");
  const saved: PlaceRecord[] = [];
  for (const place of places) saved.push(await addPlace(repo, ownerId, place));
  return saved;
}

export async function deleteOwnedPlace(repo: AtlasRepository, ownerId: string, placeId: string): Promise<void> {
  const { place } = await requirePlace(repo, ownerId, placeId, "edit");
  const removed = await repo.deletePlace(place.id);
  if (!removed) throw new DomainError("NOT_FOUND", "Place not found.");
  await touchMap(repo, ownerId, place.mapId);
}

export async function getOwnedPlace(repo: AtlasRepository, ownerId: string, placeId: string): Promise<PlaceRecord> {
  const { place } = await requirePlace(repo, ownerId, placeId);
  return place;
}

export async function markVisited(
  repo: AtlasRepository,
  ownerId: string,
  input: {
    placeId: string;
    visited: boolean;
    visitedOn?: string | null;
    personalNotes?: string | null;
    isFavorite?: boolean;
  },
): Promise<PlaceRecord> {
  const { place } = await requirePlace(repo, ownerId, input.placeId, "edit");
  const visitedOn =
    input.visitedOn === undefined
      ? input.visited
        ? place.visitedOn ?? todayIso()
        : place.visitedOn
      : cleanDate(input.visitedOn, "Visit date");
  const updated = await repo.patchPlace(place.id, {
    visited: input.visited,
    visitedOn,
    ...(await saveOwnNote(repo, ownerId, place.id, input.personalNotes)),
    isFavorite: input.isFavorite === undefined ? place.isFavorite : input.isFavorite,
    updatedAt: nowIso(),
  });
  if (!updated) throw new DomainError("NOT_FOUND", "Place not found.");
  await touchMap(repo, ownerId, place.mapId);
  return updated;
}

export async function listVisitedPlaces(
  repo: AtlasRepository,
  ownerId: string,
  mapId?: string,
): Promise<VisitedPlaceView[]> {
  if (mapId) await requireMap(repo, ownerId, mapId);
  const [places, maps] = await Promise.all([
    repo.placesForOwner(ownerId, { mapId, visitedOnly: true }),
    repo.listMaps(ownerId),
  ]);
  const mapById = new Map(maps.map((map) => [map.id, map]));
  const lists = new Map<string, ListRecord[]>();
  const views: VisitedPlaceView[] = [];
  for (const place of places.sort((a, b) => (b.visitedOn ?? "").localeCompare(a.visitedOn ?? ""))) {
    const map = mapById.get(place.mapId);
    if (!map) continue;
    if (!lists.has(map.id)) lists.set(map.id, await repo.listsForMap(map.id));
    views.push({
      place,
      map: toClientMap(map),
      list: lists.get(map.id)?.find((list) => list.id === place.listId) ?? null,
    });
  }
  return views;
}

export async function getItinerary(
  repo: AtlasRepository,
  ownerId: string,
  mapId: string,
): Promise<ItineraryDayView[]> {
  const snapshot = await loadSnapshot(repo, ownerId, mapId);
  const places = new Map(snapshot.places.map((place) => [place.id, place]));
  return snapshot.days.map((day) => ({
    ...day,
    stops: snapshot.stops
      .filter((stop) => stop.dayId === day.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .flatMap((stop) => {
        const place = places.get(stop.placeId);
        if (!place) return [];
        return [
          {
            id: stop.id,
            sortOrder: stop.sortOrder,
            timeLabel: stop.timeLabel,
            notes: stop.notes,
            locked: stop.locked,
            durationMin: stop.durationMin,
            slot: stop.slot,
            plannedStart: stop.plannedStart,
            travelFromPrevMin: stop.travelFromPrevMin,
            travelMode: stop.travelMode,
            source: stop.source,
            hoursStatus: stop.hoursStatus,
            place: {
              id: place.id,
              name: place.name,
              lat: place.lat,
              lng: place.lng,
              address: place.address,
              visited: place.visited,
              listId: place.listId,
            },
          },
        ];
      }),
  }));
}

export async function upsertTripDay(
  repo: AtlasRepository,
  ownerId: string,
  input: { mapId: string; dayNumber: number; date?: string | null; title?: string | null; notes?: string | null },
) {
  const map = await requireMap(repo, ownerId, input.mapId, "edit");
  if (map.kind !== "trip") {
    throw new DomainError("INVALID", "Day itineraries belong to trip maps.");
  }
  if (!Number.isInteger(input.dayNumber) || input.dayNumber < 1 || input.dayNumber > 60) {
    throw new DomainError("INVALID", "Day number must be a whole number from 1 to 60.");
  }
  const date = input.date === undefined ? undefined : cleanDate(input.date, "Date");
  const title = input.title === undefined ? undefined : cleanOptionalText(input.title, 80, "Day title");
  const notes = input.notes === undefined ? undefined : cleanOptionalText(input.notes, 1000, "Day notes");
  const existing = (await repo.daysForMap(map.id)).find((day) => day.dayNumber === input.dayNumber);
  if (existing) {
    const updated = await repo.patchDay(existing.id, {
      date: date === undefined ? existing.date : date,
      title: title === undefined ? existing.title : title,
      notes: notes === undefined ? existing.notes : notes,
    });
    if (!updated) throw new DomainError("NOT_FOUND", "Trip day not found.");
    await touchMap(repo, ownerId, map.id);
    return updated;
  }
  const created = {
    id: randomUUID(),
    mapId: map.id,
    dayNumber: input.dayNumber,
    date: date ?? null,
    title: title ?? null,
    notes: notes ?? null,
    ...blankDayFields(),
  };
  await repo.insertDay(created);
  await touchMap(repo, ownerId, map.id);
  return created;
}

export async function deleteTripDay(repo: AtlasRepository, ownerId: string, dayId: string): Promise<void> {
  const { day, map } = await requireDay(repo, ownerId, dayId, "edit");
  const removed = await repo.deleteDay(day.id);
  if (!removed) throw new DomainError("NOT_FOUND", "Trip day not found.");
  await touchMap(repo, ownerId, map.id);
}

export async function addItineraryStop(
  repo: AtlasRepository,
  ownerId: string,
  input: {
    dayId: string;
    placeId: string;
    timeLabel?: string | null;
    notes?: string | null;
    position?: number;
    confirmDuplicate?: boolean;
    source?: ItineraryStopRecord["source"];
    slot?: ItineraryStopRecord["slot"];
    durationMin?: number | null;
  },
) {
  const { day, map } = await requireDay(repo, ownerId, input.dayId, "edit");
  const place = (await placesToPlan(repo, map)).find((item) => item.id === input.placeId);
  if (!place) throw new DomainError("INVALID", "That place is not on this map.");
  const stops = (await repo.stopsForMap(map.id))
    .filter((stop) => stop.dayId === day.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (stops.some((stop) => stop.placeId === place.id) && !input.confirmDuplicate) {
    throw new DomainError("CONFIRM", "That place is already on this day. Add it again only if you mean to.");
  }
  const position =
    input.position == null ? stops.length : Math.max(0, Math.min(stops.length, Math.trunc(input.position)));
  const ordered = stops.map((stop) => stop.id);
  const stop = {
    id: randomUUID(),
    dayId: day.id,
    placeId: place.id,
    sortOrder: position,
    timeLabel: cleanOptionalText(input.timeLabel, 40, "Time"),
    notes: cleanOptionalText(input.notes, 500, "Stop notes"),
    ...blankStopFields(),
    source: input.source ?? "manual",
    slot: input.slot ?? null,
    durationMin: input.durationMin ?? null,
  };
  await repo.insertStop(stop);
  ordered.splice(position, 0, stop.id);
  await repo.setStopOrder(day.id, ordered);
  await touchMap(repo, ownerId, map.id);
  return stop;
}

export async function reorderItineraryStops(
  repo: AtlasRepository,
  ownerId: string,
  dayId: string,
  orderedStopIds: string[],
): Promise<void> {
  const { day, map } = await requireDay(repo, ownerId, dayId, "edit");
  const stops = (await repo.stopsForMap(map.id)).filter((stop) => stop.dayId === day.id);
  const current = new Set(stops.map((stop) => stop.id));
  const incoming = new Set(orderedStopIds);
  if (current.size !== incoming.size || [...current].some((id) => !incoming.has(id))) {
    throw new DomainError("INVALID", "Reorder must include every stop on that day, once.");
  }
  await repo.setStopOrder(day.id, orderedStopIds);
  await touchMap(repo, ownerId, map.id);
}

export async function removeItineraryStop(repo: AtlasRepository, ownerId: string, stopId: string): Promise<void> {
  const stop = await repo.getStop(stopId);
  if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
  const { map } = await requireDay(repo, ownerId, stop.dayId, "edit");
  const removed = await repo.deleteStop(stop.id);
  if (!removed) throw new DomainError("NOT_FOUND", "Stop not found.");
  const remaining = (await repo.stopsForMap(map.id))
    .filter((item) => item.dayId === stop.dayId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => item.id);
  await repo.setStopOrder(stop.dayId, remaining);
  await touchMap(repo, ownerId, map.id);
}

export async function setupPlan(repo: AtlasRepository, ownerId: string, mapId: string, input: PlanSetupInput) {
  const map = await requireMap(repo, ownerId, mapId, "edit");
  const result = await applyPlanSetup(repo, map, input, async (patch) => {
    await applyMapPatch(repo, ownerId, map.id, patch);
  });
  await touchMap(repo, ownerId, map.id);
  return result;
}

export async function refreshLegs(repo: AtlasRepository, ownerId: string, mapId: string, dayId?: string | null) {
  const map = await requireMap(repo, ownerId, mapId, "edit");
  await refreshPlanLegs(repo, map, dayId);
  await touchMap(repo, ownerId, map.id);
}

export async function updateStopPlan(
  repo: AtlasRepository,
  ownerId: string,
  stopId: string,
  patch: { locked?: boolean; durationMin?: number | null; slot?: ItineraryStopRecord["slot"] },
) {
  const stop = await repo.getStop(stopId);
  if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
  const { map } = await requireDay(repo, ownerId, stop.dayId, "edit");
  const updated = await repo.patchStop(stop.id, patch);
  if (!updated) throw new DomainError("NOT_FOUND", "Stop not found.");
  await touchMap(repo, ownerId, map.id);
  return updated;
}

export async function moveStopToDay(
  repo: AtlasRepository,
  ownerId: string,
  stopId: string,
  targetDayId: string,
  confirmDuplicate = false,
) {
  const stop = await repo.getStop(stopId);
  if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
  const { map } = await requireDay(repo, ownerId, stop.dayId, "edit");
  const target = await requireDay(repo, ownerId, targetDayId, "edit");
  if (target.map.id !== map.id) throw new DomainError("INVALID", "Move the stop to a day on the same trip.");
  if (stop.dayId === target.day.id) return stop;
  const targetStops = (await repo.stopsForMap(map.id)).filter((item) => item.dayId === target.day.id);
  if (targetStops.some((item) => item.placeId === stop.placeId) && !confirmDuplicate) {
    throw new DomainError("CONFIRM", "That place is already on that day. Move it anyway only if you mean to.");
  }
  await repo.deleteStop(stop.id);
  const next = { ...stop, dayId: target.day.id, sortOrder: targetStops.length };
  await repo.insertStop(next);
  const remaining = (await repo.stopsForMap(map.id))
    .filter((item) => item.dayId === stop.dayId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => item.id);
  await repo.setStopOrder(stop.dayId, remaining);
  await repo.setStopOrder(target.day.id, [...targetStops.map((item) => item.id), next.id]);
  await touchMap(repo, ownerId, map.id);
  return next;
}

export async function addPlaceSource(
  repo: AtlasRepository,
  ownerId: string,
  placeId: string,
  sources: SourceDraft[],
  note?: { kind: "research" | "personal"; body: string } | null,
) {
  const { place, map } = await requirePlace(repo, ownerId, placeId, "edit");
  await attachSources(repo, place, sources, ownerId, note);
  await touchMap(repo, ownerId, map.id);
  return place;
}

export async function saveImportedLink(
  repo: AtlasRepository,
  ownerId: string,
  input: {
    mapId: string;
    source: SourceDraft;
    placeId?: string | null;
    googlePlaceId?: string | null;
    name?: string | null;
    listId?: string | null;
    lat?: number | null;
    lng?: number | null;
    address?: string | null;
    note?: string | null;
  },
) {
  const map = await requireMap(repo, ownerId, input.mapId, "edit");
  const linked = (await linkedPlaces(repo, map)) ?? [];
  const places = [...(await repo.placesForMap(map.id)), ...linked.filter((item) => item.mine).map((item) => item.place)];
  const named = input.name?.trim() ?? "";
  const existing =
    (input.placeId ? places.find((place) => place.id === input.placeId) : null) ??
    (input.googlePlaceId ? places.find((place) => place.googlePlaceId === input.googlePlaceId) : null) ??
    (named ? places.find((place) => samePlaceName(place.name, named)) : null) ??
    null;
  const note = input.note?.trim() ? { kind: "personal" as const, body: input.note.trim() } : null;
  if (existing) {
    await attachSources(repo, existing, [input.source], ownerId, note);
    await touchMap(repo, ownerId, map.id);
    return { place: existing, addedSource: true as const };
  }
  if (!input.listId || !named || input.lat == null || input.lng == null) {
    throw new DomainError("INVALID", "Choose a place match before saving this link.");
  }
  const place = await addPlace(repo, ownerId, {
    listId: input.listId,
    googlePlaceId: input.googlePlaceId,
    name: named,
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    sources: [input.source],
    personalNotes: note?.body,
  });
  const filed = await fileOnTrip(repo, map, [place.id]);
  return { place: { ...place, id: filed[place.id] ?? place.id }, addedSource: false as const };
}

export async function getDayRouteUrl(
  repo: AtlasRepository,
  ownerId: string,
  dayId: string,
  travelMode: TravelMode = "walking",
) {
  const days = await getItineraryForDay(repo, ownerId, dayId);
  const points = days.stops.map((stop) => ({
    lat: stop.place.lat,
    lng: stop.place.lng,
    name: stop.place.name,
  }));
  const route = googleDirectionsUrl(points, travelMode);
  return { ...route, travelMode, dayNumber: days.dayNumber, mapId: days.mapId };
}

async function getItineraryForDay(repo: AtlasRepository, ownerId: string, dayId: string) {
  const { day } = await requireDay(repo, ownerId, dayId);
  const days = await getItinerary(repo, ownerId, day.mapId);
  const match = days.find((item) => item.id === day.id);
  if (!match) throw new DomainError("NOT_FOUND", "Trip day not found.");
  return match;
}

export async function listApiKeys(repo: AtlasRepository, ownerId: string): Promise<ApiKeyPublic[]> {
  return repo.listApiKeys(ownerId);
}

export async function createPersonalApiKey(
  repo: AtlasRepository,
  ownerId: string,
  label: string,
): Promise<{ token: string; key: ApiKeyPublic }> {
  const cleaned = requireText(label, 60, "Label");
  const generated = generateApiKey();
  const key: ApiKeyPublic & { ownerId: string; keyHash: string } = {
    id: randomUUID(),
    ownerId,
    label: cleaned,
    keyPrefix: generated.prefix,
    keyHash: generated.hash,
    createdAt: nowIso(),
    lastUsedAt: null,
    revokedAt: null,
  };
  await repo.insertApiKey(key);
  return {
    token: generated.token,
    key: {
      id: key.id,
      label: key.label,
      keyPrefix: key.keyPrefix,
      createdAt: key.createdAt,
      lastUsedAt: key.lastUsedAt,
      revokedAt: key.revokedAt,
    },
  };
}

export async function revokePersonalApiKey(repo: AtlasRepository, ownerId: string, keyId: string): Promise<void> {
  const revoked = await repo.revokeApiKey(ownerId, keyId, nowIso());
  if (!revoked) throw new DomainError("NOT_FOUND", "API key not found.");
}
