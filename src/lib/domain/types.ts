import type { IconMode } from "@/lib/icons/mode";
import type { PlaceComposition, PlaceServiceSignals } from "@/lib/places/composition";

export type MapKind = "trip" | "hometown";
export type ShareScope = "all" | "visited";
export type TravelMode = "walking" | "driving" | "transit";
export type PlaceSource = "google" | "demo";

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
}

export interface ItineraryStopRecord {
  id: string;
  dayId: string;
  placeId: string;
  sortOrder: number;
  timeLabel: string | null;
  notes: string | null;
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

export interface AtlasSnapshot {
  map: ClientMap;
  lists: ListRecord[];
  places: PlaceRecord[];
  days: TripDayRecord[];
  stops: ItineraryStopRecord[];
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
