import type { IconMode } from "../icons/mode";
import type { PlaceComposition, PlaceServiceSignals } from "../places/composition-types";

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
}

export interface TasteProfile {
  dietary: string[];
  foodVibe: string[];
  drinkVibe: string[];
  budget: string;
  pace: string;
  companions: string[];
  /** Ages of the children they travel with. Hidden from the group together with companions. */
  children: string[];
  gettingAround: string[];
  /** Can reveal health information, so other trip members never see it. */
  accessNeeds: string[];
  interests: string[];
  mustHaves: string;
  dealbreakers: string;
  notes: string;
  /** Planning fields this person does not want other trip members' assistants to see. Dietary is always shared. */
  privateFields: string[];
  /** Taste suggestions they said no to, so they are not asked again. */
  declinedSuggestions?: string[];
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

export type PreferredAi = "claude" | "chatgpt" | "grok" | "gemini";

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
  /** A hand-picked version of a private map, not a whole map. */
  isVersion: boolean;
  isMine: boolean;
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
  /** The one map that holds places you have no city for yet. */
  isEverywhere?: boolean;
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
  /** Set when a trip shows it only for places used from a city. Nothing new can go in it. */
  linked?: boolean;
  /** The map it is from, set only when Everywhere shows it beside lists from other maps. */
  onMap?: string;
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
  /** Set on a trip when the place lives in someone's city. Only its owner can edit it. */
  linked?: { mine: boolean; shareNotes: boolean };
  /** Whether people on this map can read your note. Set only when there is a note and someone to show it to. */
  sharesNotes?: boolean;
  /** Notes other people on this map chose to show. */
  othersNotes?: { by: string | null; body: string }[];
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
  legs: RouteLegRecord[];
  pendingProposal: PlanProposalRecord | null;
  /** This trip can use places saved in your cities. */
  linksPlaces?: boolean;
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
  /** Today's hours where the place is, public holidays included. Null when Google does not give them. */
  hoursToday?: string | null;
  /** Weekday, date and time where the place is. */
  localTime?: string | null;
  /** OPERATIONAL, CLOSED_TEMPORARILY or CLOSED_PERMANENTLY. */
  businessStatus?: string | null;
  website: string | null;
  phone: string | null;
  googleMapsUrl: string | null;
  types: string[];
  primaryType?: string | null;
  /** The town or city it is in, and its country, when they were asked for. */
  city?: string | null;
  country?: string | null;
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

export type { PlaceComposition, PlaceServiceSignals };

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
  /** Set only for an account that has not finished setup. */
  setup: { suggestedName: string; termsAccepted: boolean } | null;
}
