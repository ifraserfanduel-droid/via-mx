import { hashApiKey } from "@/lib/auth/api-key";
import { DEMO_MAYA_ID, type StoredInvite, type StoredLocation, type StoredMember } from "@/lib/collab/model";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { DEMO_PLACES, type DemoListKey, type DemoPlace } from "@/lib/demo/catalog";
import { normalizeIcon, normalizeTags, toPriceLevel } from "@/lib/places/taxonomy";
import { emptyProfile } from "@/lib/profile/model";
import type {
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
  UserProfile,
} from "@/lib/domain/types";
import type {
  DiscoveryCandidateRecord,
  DiscoveryMentionRecord,
  DiscoveryRunRecord,
} from "@/lib/discovery/types";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

export interface DemoAiEvent {
  id: string;
  userId: string;
  mapId: string | null;
  kind: "prompt_launched" | "mcp_action";
  provider: string;
  summary: string;
  promptText: string | null;
  toolName: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DemoDb {
  maps: MapRecord[];
  lists: ListRecord[];
  places: PlaceRecord[];
  days: TripDayRecord[];
  stops: ItineraryStopRecord[];
  apiKeys: StoredApiKey[];
  profile: UserProfile;
  aiEvents: DemoAiEvent[];
  aiThreads: Record<string, string>;
  members: StoredMember[];
  placeSources: PlaceSourceRecord[];
  placeNotes: PlaceNoteRecord[];
  noteLinks: NoteSourceLink[];
  sourceVerdicts: SourceVerdictRecord[];
  discoveryRuns: DiscoveryRunRecord[];
  discoveryCandidates: DiscoveryCandidateRecord[];
  discoveryMentions: DiscoveryMentionRecord[];
  routeLegs: RouteLegRecord[];
  proposals: PlanProposalRecord[];
  invites: StoredInvite[];
  locations: StoredLocation[];
}

const STAMP = "2026-03-20T15:00:00.000Z";

const LIST_META: Record<DemoListKey, { name: string; emoji: string; color: string; description: string }> = {
  food: { name: "Food", emoji: "tacos", color: "#c24d2c", description: "Meals worth a walk or a wait." },
  vegan: { name: "Vegan", emoji: "vegan", color: "#3d7a45", description: "Plant-forward, not an afterthought." },
  mezcal: { name: "Mezcal", emoji: "mezcal", color: "#a86b2a", description: "One good drink, not a crawl." },
  coffee: { name: "Coffee", emoji: "coffee", color: "#6b4a32", description: "Stops that are actually about coffee." },
  sights: { name: "Sights", emoji: "museum", color: "#2a4b7c", description: "The places that orient the map." },
  beaches: { name: "Beaches", emoji: "beach", color: "#0e6b63", description: "Swim first, club second." },
  books: { name: "Bookshops", emoji: "book", color: "#6d4c7d", description: "Shops worth leaving the main street for." },
  pubs: { name: "Pubs", emoji: "pub", color: "#8f3d3d", description: "One round, then back outside." },
  walks: { name: "Walks", emoji: "boot", color: "#5c6b32", description: "Hills, gardens, and the long way." },
};

function nextId(prefix: string, n: number): string {
  return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export function buildSeed(demoToken: string): DemoDb {
  let listCount = 1;
  let placeCount = 1;
  let dayCount = 1;
  let stopCount = 1;

  const tulumId = "10000001-0000-4000-8000-000000000001";
  const edinburghId = "10000001-0000-4000-8000-000000000002";

  const maps: MapRecord[] = [
    {
      id: tulumId,
      ownerId: DEMO_USER_ID,
      title: "Tulum long weekend",
      slug: "tulum-long-weekend",
      kind: "trip",
      destination: "Tulum",
      description: "Four days on the beach road and in town. Ruins at opening, one serious dinner, and no second beach club.",
      startDate: "2026-12-16",
      endDate: "2026-12-19",
      coverEmoji: "wave",
      isPublic: true,
      shareScope: "all",
      centerLat: 20.2,
      centerLng: -87.45,
      countryCode: "MX",
      tripBrief: {
        tripType: "weekend",
        stayName: "Hotel in Tulum Centro",
        stayLat: 20.211,
        stayLng: -87.465,
        pace: "Balanced",
        budget: "$$",
      },
      planSettings: { pace: "Balanced", budget: "$$", transport: "walk_taxi", dayStart: "08:30", dayEnd: "22:00" },
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    {
      id: edinburghId,
      ownerId: DEMO_USER_ID,
      title: "Edinburgh city guide",
      slug: "edinburgh-city-guide",
      kind: "hometown",
      destination: "Edinburgh",
      description: "A living guide for coming back: hills, one whisky bar, and the bookshops that justify the weather.",
      startDate: null,
      endDate: null,
      coverEmoji: "neighborhood",
      isPublic: true,
      shareScope: "visited",
      centerLat: 55.9533,
      centerLng: -3.1883,
      countryCode: "GB",
      tripBrief: {},
      planSettings: {},
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ];

  const lists: ListRecord[] = [];
  const listIds = new Map<string, string>();

  function ensureList(mapId: string, key: DemoListKey) {
    const idKey = `${mapId}:${key}`;
    const existing = listIds.get(idKey);
    if (existing) return existing;
    const meta = LIST_META[key];
    const id = nextId("20000001", listCount++);
    listIds.set(idKey, id);
    lists.push({
      id,
      mapId,
      name: meta.name,
      emoji: meta.emoji,
      color: meta.color,
      description: meta.description,
      sortOrder: lists.filter((list) => list.mapId === mapId).length,
      createdAt: STAMP,
    });
    return id;
  }

  const places: PlaceRecord[] = [];
  const placeIds = new Map<string, string>();

  for (const source of DEMO_PLACES) {
    if (!source.saved) continue;
    const mapId = source.city === "tulum" ? tulumId : edinburghId;
    const listId = ensureList(mapId, source.list);
    const id = nextId("30000001", placeCount++);
    placeIds.set(source.key, id);
    places.push(placeFromSource(id, mapId, listId, source));
  }

  const days: TripDayRecord[] = [
    day(nextId("40000001", dayCount++), tulumId, 1, "2026-12-16", "Ruins, then the sea", "Be on the cliff path at opening."),
    day(nextId("40000001", dayCount++), tulumId, 2, "2026-12-17", "Cenote and town", "Leave the cenote before it feels crowded."),
    day(nextId("40000001", dayCount++), tulumId, 3, "2026-12-18", "One beach afternoon", "The club is the plan. Do not add a second."),
    day(nextId("40000001", dayCount++), tulumId, 4, "2026-12-19", "Slow exit", "Lunch in town, then the road."),
  ];

  const stopPlan: Array<[number, string, string]> = [
    [0, "9:00", "demo:tulum-ruins"],
    [0, "13:00", "demo:playa-paraiso"],
    [0, "19:00", "demo:hartwood"],
    [1, "9:30", "demo:gran-cenote"],
    [1, "13:00", "demo:kibok"],
    [1, "19:30", "demo:gitano"],
    [2, "9:00", "demo:matcha-mama"],
    [2, "12:30", "demo:papaya-playa"],
    [2, "18:30", "demo:raw-love"],
    [3, "11:00", "demo:burrito-amor"],
  ];

  const stops: ItineraryStopRecord[] = stopPlan.map(([dayIndex, timeLabel, key], index) => ({
    id: nextId("50000001", stopCount++),
    dayId: days[dayIndex].id,
    placeId: requiredPlaceId(placeIds, key),
    sortOrder: stopPlan.slice(0, index).filter(([candidate]) => candidate === dayIndex).length,
    timeLabel,
    notes: null,
    locked: false,
    durationMin: null,
    slot: null,
    plannedStart: null,
    travelFromPrevMin: null,
    travelMode: null,
    source: "manual",
    hoursStatus: null,
  }));

  const apiKeys: StoredApiKey[] = [
    {
      id: "60000001-0000-4000-8000-000000000001",
      ownerId: DEMO_USER_ID,
      label: "Local demo",
      keyPrefix: demoToken.slice(0, 15),
      keyHash: hashApiKey(demoToken),
      createdAt: STAMP,
      lastUsedAt: null,
      revokedAt: null,
    },
  ];

  const members: StoredMember[] = [
    {
      id: "70000001-0000-4000-8000-000000000001",
      mapId: tulumId,
      userId: DEMO_MAYA_ID,
      role: "editor",
      displayName: "Maya",
      avatarColor: "#0E6B63",
      joinedAt: STAMP,
    },
  ];
  const locations: StoredLocation[] = [
    {
      id: "70000001-0000-4000-8000-000000000002",
      mapId: tulumId,
      userId: DEMO_MAYA_ID,
      lat: 20.211,
      lng: -87.438,
      accuracyM: 18,
      heading: null,
      sharingUntil: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      statusNote: "Heading to dinner",
      updatedAt: new Date().toISOString(),
    },
  ];

  return {
    maps,
    lists,
    places,
    days,
    stops,
    apiKeys,
    profile: emptyProfile(),
    aiEvents: [],
    aiThreads: {},
    members,
    invites: [],
    locations,
    placeSources: [],
    placeNotes: [],
    noteLinks: [],
    sourceVerdicts: [],
    discoveryRuns: [],
    discoveryCandidates: [],
    discoveryMentions: [],
    routeLegs: [],
    proposals: [],
  };
}

function day(
  id: string,
  mapId: string,
  dayNumber: number,
  date: string,
  title: string,
  notes: string,
): TripDayRecord {
  return {
    id,
    mapId,
    dayNumber,
    date,
    title,
    notes,
    baseName: "Hotel in Tulum Centro",
    basePlaceId: null,
    baseLat: 20.211,
    baseLng: -87.465,
    dayStart: "08:30",
    dayEnd: "22:00",
  };
}

function requiredPlaceId(placeIds: Map<string, string>, key: string): string {
  const id = placeIds.get(key);
  if (!id) throw new Error(`Missing demo place ${key}`);
  return id;
}

function placeFromSource(id: string, mapId: string, listId: string, source: DemoPlace): PlaceRecord {
  return {
    id,
    mapId,
    listId,
    googlePlaceId: source.key,
    name: source.name,
    address: source.address,
    lat: source.lat,
    lng: source.lng,
    rating: source.rating,
    userRatingsTotal: source.userRatingsTotal,
    priceLevel: toPriceLevel(source.priceLevel),
    weekdayHours: source.weekdayHours,
    openNow: null,
    website: null,
    phone: null,
    googleMapsUrl: null,
    researchNotes: source.researchNotes,
    personalNotes: source.personalNotes ?? null,
    icon: normalizeIcon(source.icon),
    tags: normalizeTags(source.tags),
    visited: source.visited ?? false,
    visitedOn: source.visitedOn ?? null,
    isFavorite: source.isFavorite ?? false,
    addedBy: source.key === "demo:hartwood" ? DEMO_MAYA_ID : null,
    photoRefs: null,
    composition: null,
    openingPeriods: null,
    hoursFetchedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}
