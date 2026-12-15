import type {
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
import type {
  DiscoveryCandidateRecord,
  DiscoveryMentionRecord,
  DiscoveryRunRecord,
} from "@/lib/discovery/types";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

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

  sourcesForMap(mapId: string): Promise<PlaceSourceRecord[]>;
  getSource(sourceId: string): Promise<PlaceSourceRecord | null>;
  insertSource(source: PlaceSourceRecord): Promise<void>;
  patchSource(
    sourceId: string,
    patch: Partial<
      Pick<
        PlaceSourceRecord,
        | "views"
        | "likes"
        | "comments"
        | "shares"
        | "followers"
        | "creatorFollowers"
        | "metricsProvider"
        | "metricsCheckedAt"
      >
    >,
  ): Promise<PlaceSourceRecord | null>;
  deleteSource(sourceId: string): Promise<boolean>;

  notesForMap(mapId: string): Promise<PlaceNoteRecord[]>;
  insertNote(note: PlaceNoteRecord): Promise<void>;
  patchNote(noteId: string, patch: Partial<Pick<PlaceNoteRecord, "body" | "updatedAt">>): Promise<PlaceNoteRecord | null>;

  noteLinksForMap(mapId: string): Promise<NoteSourceLink[]>;
  linkNoteSource(link: NoteSourceLink): Promise<void>;

  verdictsForMap(mapId: string): Promise<SourceVerdictRecord[]>;
  insertVerdict(verdict: SourceVerdictRecord): Promise<void>;

  discoveryRunsForMap(mapId: string): Promise<DiscoveryRunRecord[]>;
  getDiscoveryRun(runId: string): Promise<DiscoveryRunRecord | null>;
  insertDiscoveryRun(run: DiscoveryRunRecord): Promise<void>;
  patchDiscoveryRun(
    runId: string,
    patch: Partial<
      Pick<DiscoveryRunRecord, "status" | "spendUsd" | "stats" | "error" | "startedAt" | "finishedAt" | "providers">
    >,
  ): Promise<DiscoveryRunRecord | null>;

  discoveryCandidatesForRun(runId: string): Promise<DiscoveryCandidateRecord[]>;
  insertDiscoveryCandidate(candidate: DiscoveryCandidateRecord): Promise<void>;
  patchDiscoveryCandidate(
    candidateId: string,
    patch: Partial<
      Pick<
        DiscoveryCandidateRecord,
        | "status"
        | "placeId"
        | "decidedAt"
        | "mentionCount"
        | "foundVia"
        | "googlePlaceId"
        | "matchConfidence"
        | "rating"
        | "userRatingsTotal"
        | "address"
        | "lat"
        | "lng"
      >
    >,
  ): Promise<DiscoveryCandidateRecord | null>;

  discoveryMentionsForRun(runId: string): Promise<DiscoveryMentionRecord[]>;
  insertDiscoveryMention(mention: DiscoveryMentionRecord): Promise<void>;

  legsForMap(mapId: string): Promise<RouteLegRecord[]>;
  upsertLeg(leg: RouteLegRecord): Promise<void>;

  pendingProposal(mapId: string): Promise<PlanProposalRecord | null>;
  getProposal(proposalId: string): Promise<PlanProposalRecord | null>;
  insertProposal(proposal: PlanProposalRecord): Promise<void>;
  updateProposal(proposalId: string, patch: Partial<Pick<PlanProposalRecord, "status" | "decidedAt" | "result">>): Promise<void>;
  recentProposalCount(userId: string, sinceIso: string): Promise<number>;
}
