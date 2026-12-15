import type { IconMode } from "@/lib/icons/mode";
import type { PlaceComposition, PlaceServiceSignals } from "@/lib/places/composition";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

export type MapKind = "trip" | "hometown";
export type ShareScope = "all" | "visited";
export type TravelMode = "walking" | "driving" | "transit";
export type PlaceSource = "google" | "demo";

export type PlanPace = "Relaxed" | "Balanced" | "Packed";
export type PlanBudget = "$" | "$$" | "$$$" | "Mix";
export type PlanTransport = "walk_taxi" | "bike" | "car";
export type PlanTravelMode = "walking" | "driving" | "transit" | "cycling";
export type StopSlot = "breakfast" | "coffee" | "morning" | "lunch" | "afternoon" | "dinner" | "evening";
export type StopOrigin = "manual" | "generated" | "swapped" | "mcp";
export type HoursStatus = "open" | "closed" | "unknown";

/** One plan per trip map. Phase 2 generation reads this and writes a proposal before changing stops. */
export interface PlanSettings {
  pace?: PlanPace;
  budget?: PlanBudget;
  dietary?: string[];
  interests?: string[];
  transport?: PlanTransport;
  dayStart?: string;
  dayEnd?: string;
  mustSeePlaceIds?: string[];
  /** Independent place_sources raise a place in generated plans. Omitted means on. */
  rankBySources?: boolean;
  /** Verdict term in ranking. Omitted means on (when rankBySources is on). */
  rankByVerdicts?: boolean;
  /** Minimum creator followers for a social mention to count as credible. Default 10_000. */
  credibleMinFollowers?: number;
  /** Minimum post views for a social mention to count as credible. Default 50_000. OR with followers. */
  credibleMinViews?: number;
}

export type SourceType = "google" | "x" | "reddit" | "instagram" | "tiktok" | "youtube" | "blog" | "friend" | "ai_client";
export type SourceVia = "app" | "paste_link" | "mcp" | "discovery" | "import";

export interface SourceDraft {
  type: SourceType;
  url?: string | null;
  authorName?: string | null;
  authorHandle?: string | null;
  title?: string | null;
  snippet?: string | null;
  externalId?: string | null;
  addedVia?: SourceVia;
  aiClientName?: string | null;
  metadata?: Record<string, unknown>;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  followers?: number | null;
  creatorFollowers?: number | null;
}

export interface TasteProfile {
  dietary: string[];
  foodVibe: string[];
  drinkVibe: string[];
  budget: string;
  pace: string;
  companions: string[];
  interests: string[];
  mustHaves: string;
  dealbreakers: string;
  notes: string;
  /** Planning fields this person does not want other trip members' assistants to see. Dietary is always shared. */
  privateFields: string[];
}

export type TripType = "city" | "beach" | "multi-stop" | "food-wine" | "family" | "adventure" | "weekend";

export interface TripPoint {
  place: string;
  date?: string;
  lat?: number;
  lng?: number;
}

export interface TripStop {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  stayName?: string;
  lat?: number;
  lng?: number;
}

export interface TripBrief {
  tripType?: TripType;
  arrival?: TripPoint;
  departure?: TripPoint;
  stops?: TripStop[];
  stayName?: string;
  stayArea?: string;
  stayLat?: number;
  stayLng?: number;
  travelParty?: string;
  tripVibe?: string[];
  budget?: string;
  pace?: string;
  mustDos?: string;
  dietaryOverride?: string[];
  extraNotes?: string;
}

export type PreferredAi = "claude" | "chatgpt" | "grok";

export interface UserProfile {
  homeCity: string | null;
  tasteProfile: TasteProfile;
  onboardingCompleted: boolean;
  preferredAi: PreferredAi | null;
  iconMode: IconMode;
}

export interface DiscoverMap {
  id: string;
  title: string;
  slug: string;
  destination: string | null;
  coverEmoji: string;
  creatorName: string;
  placeCount: number;
  createdAt: string;
}

export interface MapRecord {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  kind: MapKind;
  destination: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  coverEmoji: string;
  isPublic: boolean;
  shareScope: ShareScope;
  centerLat: number;
  centerLng: number;
  /** ISO alpha-2. Null falls back to the map centre when choosing cuisine flags. */
  countryCode: string | null;
  tripBrief: TripBrief;
  planSettings: PlanSettings;
  createdAt: string;
  updatedAt: string;
}

export type ClientMap = Omit<MapRecord, "ownerId"> & {
  accessRole?: "owner" | "editor" | "viewer";
  memberCount?: number;
};

export interface ListRecord {
  id: string;
  mapId: string;
  name: string;
  emoji: string;
  color: string;
  description: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface PlacePhotoAttribution {
  displayName: string;
  uri: string | null;
  photoUri: string | null;
}

export interface PlacePhotoRef {
  name: string;
  attributions: PlacePhotoAttribution[];
}

export interface PlaceRecord {
  id: string;
  mapId: string;
  listId: string;
  googlePlaceId: string | null;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  userRatingsTotal: number | null;
  priceLevel: number | null;
  weekdayHours: string[];
  openNow: boolean | null;
  website: string | null;
  phone: string | null;
  googleMapsUrl: string | null;
  researchNotes: string | null;
  personalNotes: string | null;
  icon: string | null;
  tags: string[];
  visited: boolean;
  visitedOn: string | null;
  isFavorite: boolean;
  addedBy: string | null;
  /** Null until Places photos have been fetched. An empty list means there are none. */
  photoRefs: PlacePhotoRef[] | null;
  /** Null means a single icon, derived from the place icon. An AI or user mix overrides that. */
  composition: PlaceComposition | null;
  /** Parsed from weekdayHours. Null until Plan has read the text. */
  openingPeriods: unknown | null;
  hoursFetchedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TripDayRecord {
  id: string;
  mapId: string;
  dayNumber: number;
  date: string | null;
  title: string | null;
  notes: string | null;
  baseName: string | null;
  basePlaceId: string | null;
  baseLat: number | null;
  baseLng: number | null;
  dayStart: string | null;
  dayEnd: string | null;
}

export interface ItineraryStopRecord {
  id: string;
  dayId: string;
  placeId: string;
  sortOrder: number;
  timeLabel: string | null;
  notes: string | null;
  locked: boolean;
  durationMin: number | null;
  slot: StopSlot | null;
  plannedStart: string | null;
  travelFromPrevMin: number | null;
  travelMode: PlanTravelMode | null;
  source: StopOrigin;
  hoursStatus: HoursStatus | null;
}

export interface PlaceSourceRecord {
  id: string;
  mapId: string;
  placeId: string;
  sourceType: SourceType;
  url: string | null;
  canonicalUrl: string | null;
  externalId: string | null;
  authorName: string | null;
  authorHandle: string | null;
  title: string | null;
  snippet: string | null;
  publishedAt: string | null;
  capturedAt: string;
  addedBy: string | null;
  addedVia: SourceVia;
  aiClientName: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  followers: number | null;
  creatorFollowers: number | null;
  metricsProvider: string | null;
  metricsCheckedAt: string | null;
}

export interface PlaceNoteRecord {
  id: string;
  placeId: string;
  kind: "research" | "personal";
  body: string;
  addedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NoteSourceLink {
  noteId: string;
  sourceId: string;
}

export interface RouteLegRecord {
  id: string;
  mapId: string;
  originKey: string;
  destKey: string;
  travelMode: PlanTravelMode;
  durationS: number;
  distanceM: number;
  polyline: string | null;
  source: "google" | "estimate";
  fetchedAt: string;
}

export interface ApiKeyPublic {
  id: string;
  label: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface StoredApiKey extends ApiKeyPublic {
  ownerId: string;
  keyHash: string;
}

export type ProposalKind = "generate" | "regenerate" | "swap";
export type ProposalStatus = "pending" | "accepted" | "discarded" | "failed";

export interface ProposalSuggestion {
  googlePlaceId: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  rating: number | null;
  userRatingsTotal: number | null;
  priceLevel: number | null;
  weekdayHours: string[];
  tags: string[];
  primaryType: string | null;
}

export interface ProposalStop {
  placeId: string | null;
  suggestion: ProposalSuggestion | null;
  name: string;
  slot: StopSlot;
  durationMin: number;
  reason: string;
  locked: boolean;
  suggested: boolean;
  sourceBadge: string | null;
  verdictScore?: number | null;
  verdictWarnings?: string[];
  plannedStart: string | null;
  hoursStatus: HoursStatus;
}

export interface ProposalDay {
  dayId: string;
  dayNumber: number;
  date: string | null;
  stops: ProposalStop[];
  removedPlaceIds: string[];
  note: string | null;
  openSlots: StopSlot[];
}

export interface SwapAlternative {
  placeId: string | null;
  suggestion: ProposalSuggestion | null;
  name: string;
  reason: string;
  meters: number;
  sourceBadge: string | null;
  verdictScore?: number | null;
  verdictWarnings?: string[];
  suggested: boolean;
  hoursStatus: HoursStatus;
  slot: StopSlot;
  durationMin: number;
}

export interface PlanProposalResult {
  summary: string;
  notices: string[];
  days: ProposalDay[];
  unplaced: { placeId: string; name: string; reason: string }[];
  swap: {
    stopId: string;
    dayId: string;
    currentPlaceId: string;
    alternatives: SwapAlternative[];
  } | null;
}

export interface PlanProposalRecord {
  id: string;
  mapId: string;
  createdBy: string;
  kind: ProposalKind;
  status: ProposalStatus;
  input: Record<string, unknown>;
  result: PlanProposalResult;
  model: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface AtlasSnapshot {
  map: ClientMap;
  lists: ListRecord[];
  places: PlaceRecord[];
  days: TripDayRecord[];
  stops: ItineraryStopRecord[];
  sources: PlaceSourceRecord[];
  notes: PlaceNoteRecord[];
  noteLinks: NoteSourceLink[];
  /** Current verdict per source (newest checked_at). Empty in older clients. */
  verdicts: SourceVerdictRecord[];
  legs: RouteLegRecord[];
  pendingProposal: PlanProposalRecord | null;
}

export interface OwnerStats {
  maps: number;
  cities: number;
  places: number;
  visited: number;
  favorites: number;
}

export interface AtlasBundle {
  snapshot: AtlasSnapshot;
  maps: ClientMap[];
  stats: OwnerStats;
}

export interface PublicAtlas {
  map: ClientMap;
  lists: ListRecord[];
  places: PlaceRecord[];
  days: TripDayRecord[];
  stops: ItineraryStopRecord[];
  sources: PlaceSourceRecord[];
  notes: PlaceNoteRecord[];
  noteLinks: NoteSourceLink[];
}

export interface PlaceSearchResult {
  googlePlaceId: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  userRatingsTotal: number | null;
  priceLevel: string | null;
  weekdayHours: string[];
  openNow: boolean | null;
  website: string | null;
  phone: string | null;
  googleMapsUrl: string | null;
  types: string[];
  primaryType?: string | null;
  servesBeer?: boolean;
  servesWine?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  servesBrunch?: boolean;
  servesVegetarianFood?: boolean;
  servesCocktails?: boolean;
  source: PlaceSource;
}

export type { PlaceServiceSignals };

export interface ItineraryStopView {
  id: string;
  sortOrder: number;
  timeLabel: string | null;
  notes: string | null;
  locked: boolean;
  durationMin: number | null;
  slot: StopSlot | null;
  plannedStart: string | null;
  travelFromPrevMin: number | null;
  travelMode: PlanTravelMode | null;
  source: StopOrigin;
  hoursStatus: HoursStatus | null;
  place: {
    id: string;
    name: string;
    lat: number;
    lng: number;
    address: string | null;
    visited: boolean;
    listId: string;
  };
}

export interface ItineraryDayView {
  id: string;
  mapId: string;
  dayNumber: number;
  date: string | null;
  title: string | null;
  notes: string | null;
  baseName: string | null;
  basePlaceId: string | null;
  baseLat: number | null;
  baseLng: number | null;
  dayStart: string | null;
  dayEnd: string | null;
  stops: ItineraryStopView[];
}

export interface VisitedPlaceView {
  place: PlaceRecord;
  map: ClientMap;
  list: ListRecord | null;
}

export interface MissingEnv {
  key: string;
  purpose: string;
}

export interface BootPayload {
  mode: "demo" | "supabase";
  email: string | null;
  displayName: string | null;
  missing: MissingEnv[];
  mapsKey: string | null;
  googleMapId: string;
  demoKey: string | null;
  maps: ClientMap[];
  snapshot: AtlasSnapshot | null;
  stats: OwnerStats;
  profile: UserProfile;
}
