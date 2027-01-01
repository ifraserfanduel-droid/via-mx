import type { PersonNote } from "@via-mx/shared/domain/place-notes";
import type { KeptPlace, LinkedTripPlace } from "@via-mx/shared/domain/trip-places";
import type {
  AtlasSnapshot,
  ApiKeyPublic,
  ItineraryStopRecord,
  ListRecord,
  MapRecord,
  NoteSourceLink,
  PlaceNoteRecord,
  PlaceRecord,
  PlaceSourceRecord,
  PlanProposalRecord,
  RouteLegRecord,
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

  /** Places a trip uses from people's cities. Null when the database can't link places yet. */
  linkedPlaces(mapId: string): Promise<LinkedTripPlace[] | null>;
  linkPlaces(mapId: string, placeIds: string[]): Promise<void>;
  unlinkPlace(mapId: string, placeId: string): Promise<boolean>;
  /** Files places the trip's owner just added in their city. Gives each place's id afterwards. */
  fileTripPlaces(mapId: string, placeIds: string[]): Promise<Record<string, string>>;
  keepTripPlace(mapId: string, placeId: string): Promise<KeptPlace>;
  shareTripNotes(mapId: string, placeId: string, share: boolean): Promise<boolean>;
  /** The title of a trip for each use of a place, or of any place on a map. */
  /** Whether this server can put city places on trips. */
  canLinkPlaces(): Promise<boolean>;
  /** A place from someone's city, as the reader sees it on a trip they share. Only needed where the database rules don't apply. */
  placeOnSharedTrip(placeId: string): Promise<LinkedTripPlace | null>;
  /** Titles of the trips that use any of your own places. */
  tripsUsingPlaces(placeIds: string[]): Promise<string[]>;
  tripsUsing(target: { placeId: string } | { mapId: string }): Promise<string[]>;
  /** What is needed to show photos of a place seen on a trip. */
  tripPlacePhotos(placeId: string): Promise<Pick<PlaceRecord, "googlePlaceId" | "photoRefs"> | null>;
  /** Your notes on these maps, and ones shown to you. Empty when the database still keeps notes on the place. */
  personNotes(mapIds: string[], userId: string): Promise<PersonNote[]>;
  /** Saves your own note. False when the database still keeps notes on the place. */
  setPersonNote(placeId: string, userId: string, body: string | null, shared?: boolean): Promise<boolean>;
  provenanceForPlaces(placeIds: string[]): Promise<Pick<AtlasSnapshot, "sources" | "notes" | "noteLinks">>;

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

  sourcesForMap(mapId: string): Promise<PlaceSourceRecord[]>;
  insertSource(source: PlaceSourceRecord): Promise<void>;
  deleteSource(sourceId: string): Promise<boolean>;

  notesForMap(mapId: string): Promise<PlaceNoteRecord[]>;
  insertNote(note: PlaceNoteRecord): Promise<void>;
  patchNote(noteId: string, patch: Partial<Pick<PlaceNoteRecord, "body" | "updatedAt">>): Promise<PlaceNoteRecord | null>;

  noteLinksForMap(mapId: string): Promise<NoteSourceLink[]>;
  linkNoteSource(link: NoteSourceLink): Promise<void>;

  legsForMap(mapId: string): Promise<RouteLegRecord[]>;
  upsertLeg(leg: RouteLegRecord): Promise<void>;

  pendingProposal(mapId: string): Promise<PlanProposalRecord | null>;
  getProposal(proposalId: string): Promise<PlanProposalRecord | null>;
  insertProposal(proposal: PlanProposalRecord): Promise<void>;
  updateProposal(proposalId: string, patch: Partial<Pick<PlanProposalRecord, "status" | "decidedAt" | "result">>): Promise<void>;
  recentProposalCount(userId: string, sinceIso: string): Promise<number>;
}
