import { ownMapsFilter } from "@/lib/maps/local-map";
import type { PlacePoint } from "@/lib/maps/saved-cities";
import type {
  AtlasSnapshot,
  ClientMap,
  ItineraryStopRecord,
  ListRecord,
  NoteSourceLink,
  OwnerStats,
  PlaceComposition,
  PlaceNoteRecord,
  PlacePhotoAttribution,
  PlacePhotoRef,
  PlaceRecord,
  PlaceSourceRecord,
  PlanProposalRecord,
  ProposalKind,
  ProposalStatus,
  SourceType,
  SourceVia,
  TripDayRecord,
} from "@via-mx/shared/domain/types";

import type { SearchEvent } from "@via-mx/shared/domain/searches";
import { getSupabase } from "@/lib/supabase";

type Row = Record<string, unknown>;

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function bool(value: unknown): boolean {
  return value === true;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const SOURCE_TYPES: SourceType[] = ["google", "x", "reddit", "instagram", "tiktok", "youtube", "blog", "friend", "ai_client"];
const SOURCE_VIAS: SourceVia[] = ["app", "paste_link", "mcp", "discovery", "import"];

function isPlacePhotoName(name: string): boolean {
  if (name.length < 16 || name.length > 1500 || name.includes("..")) return false;
  const match = /^places\/([^/]+)\/photos\/([^/]+)$/.exec(name);
  if (!match) return false;
  return /^[A-Za-z0-9_-]+$/.test(match[1]) && /^[A-Za-z0-9_-]+$/.test(match[2]);
}

function photoAttributions(value: unknown): PlacePhotoAttribution[] {
  if (!Array.isArray(value)) return [];
  const attributions: PlacePhotoAttribution[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const displayName = typeof record.displayName === "string" ? record.displayName.trim() : "";
    if (!displayName) continue;
    attributions.push({
      displayName,
      uri: typeof record.uri === "string" ? record.uri : null,
      photoUri: typeof record.photoUri === "string" ? record.photoUri : null,
    });
    if (attributions.length === 3) break;
  }
  return attributions;
}

function photoRefsFromJson(value: unknown): PlacePhotoRef[] | null {
  if (!Array.isArray(value)) return null;
  const photos: PlacePhotoRef[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : "";
    if (!isPlacePhotoName(name)) continue;
    photos.push({ name, attributions: photoAttributions(record.attributions) });
    if (photos.length === 5) break;
  }
  return photos.length > 0 ? photos : null;
}

function sourceFromRow(row: Row): PlaceSourceRecord {
  const type = text(row.source_type);
  const via = text(row.added_via);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    placeId: String(row.place_id),
    sourceType: SOURCE_TYPES.includes(type as SourceType) ? (type as SourceType) : "blog",
    url: text(row.url),
    canonicalUrl: text(row.canonical_url),
    externalId: text(row.external_id),
    authorName: text(row.author_name),
    authorHandle: text(row.author_handle),
    title: text(row.title),
    snippet: text(row.snippet),
    publishedAt: text(row.published_at),
    capturedAt: String(row.captured_at ?? row.created_at),
    addedBy: text(row.added_by),
    addedVia: SOURCE_VIAS.includes(via as SourceVia) ? (via as SourceVia) : "app",
    aiClientName: text(row.ai_client_name),
    metadata: row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? (row.metadata as Record<string, unknown>) : {},
    createdAt: String(row.created_at),
  };
}

function noteFromRow(row: Row): PlaceNoteRecord {
  return {
    id: String(row.id),
    placeId: String(row.place_id),
    kind: row.kind === "research" ? "research" : "personal",
    body: String(row.body ?? ""),
    addedBy: text(row.added_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  };
}

function parseComposition(value: unknown): PlaceComposition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as { slices?: unknown; source?: unknown };
  if (!Array.isArray(record.slices)) return null;
  const slices = record.slices
    .map((slice) => {
      if (!slice || typeof slice !== "object") return null;
      const s = slice as { key?: unknown; weight?: unknown };
      if (typeof s.key !== "string" || typeof s.weight !== "number") return null;
      return { key: s.key, weight: s.weight };
    })
    .filter((slice): slice is { key: string; weight: number } => slice != null);
  if (slices.length === 0) return null;
  const source = record.source === "ai" || record.source === "user" ? record.source : "default";
  return { slices, source };
}

function mapFromRow(row: Row): ClientMap {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    kind: row.kind === "hometown" ? "hometown" : "trip",
    destination: text(row.destination),
    description: text(row.description),
    startDate: text(row.start_date),
    endDate: text(row.end_date),
    coverEmoji: String(row.cover_emoji ?? "map"),
    isPublic: bool(row.is_public),
    shareScope: row.share_scope === "visited" ? "visited" : "all",
    centerLat: num(row.center_lat) ?? 0,
    centerLng: num(row.center_lng) ?? 0,
    countryCode: text(row.country_code),
    tripBrief: (row.trip_brief as ClientMap["tripBrief"]) ?? {},
    planSettings: (row.plan_settings as ClientMap["planSettings"]) ?? {},
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function listFromRow(row: Row): ListRecord {
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    name: String(row.name),
    emoji: String(row.emoji),
    color: String(row.color ?? "#BAE6FD"),
    description: text(row.description),
    sortOrder: num(row.sort_order) ?? 0,
    createdAt: String(row.created_at),
  };
}

function placeFromRow(row: Row): PlaceRecord {
  const price = row.price_level;
  let priceLevel: number | null = null;
  if (typeof price === "number") priceLevel = price;
  if (typeof price === "string") {
    const match = price.match(/\d/);
    if (match) priceLevel = Number(match[0]);
  }
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    listId: String(row.list_id),
    googlePlaceId: text(row.google_place_id),
    name: String(row.name),
    address: text(row.address),
    lat: num(row.lat) ?? 0,
    lng: num(row.lng) ?? 0,
    rating: num(row.rating),
    userRatingsTotal: num(row.user_ratings_total),
    priceLevel,
    weekdayHours: strings(row.weekday_hours),
    openNow: row.open_now == null ? null : bool(row.open_now),
    website: text(row.website),
    phone: text(row.phone),
    googleMapsUrl: text(row.google_maps_url),
    researchNotes: text(row.research_notes),
    personalNotes: text(row.personal_notes),
    icon: text(row.icon),
    tags: strings(row.tags),
    visited: bool(row.visited),
    visitedOn: text(row.visited_on),
    isFavorite: bool(row.is_favorite),
    addedBy: text(row.added_by),
    photoRefs: photoRefsFromJson(row.photo_refs),
    composition: parseComposition(row.composition),
    openingPeriods: row.opening_periods ?? null,
    hoursFetchedAt: text(row.hours_fetched_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function dayFromRow(row: Row): TripDayRecord {
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    dayNumber: num(row.day_number) ?? 1,
    date: text(row.day_date),
    title: text(row.title),
    notes: text(row.notes),
    baseName: text(row.base_name),
    basePlaceId: text(row.base_place_id),
    baseLat: num(row.base_lat),
    baseLng: num(row.base_lng),
    dayStart: text(row.day_start),
    dayEnd: text(row.day_end),
  };
}

function stopFromRow(row: Row): ItineraryStopRecord {
  return {
    id: String(row.id),
    dayId: String(row.day_id),
    placeId: String(row.place_id),
    sortOrder: num(row.sort_order) ?? 0,
    timeLabel: text(row.time_label),
    notes: text(row.notes),
    locked: bool(row.locked),
    durationMin: num(row.duration_min),
    slot: text(row.slot) as ItineraryStopRecord["slot"],
    plannedStart: text(row.planned_start),
    travelFromPrevMin: num(row.travel_from_prev_min),
    travelMode: text(row.travel_mode) as ItineraryStopRecord["travelMode"],
    source: (text(row.source) ?? "manual") as ItineraryStopRecord["source"],
    hoursStatus: text(row.hours_status) as ItineraryStopRecord["hoursStatus"],
  };
}

export async function listOwnedMaps(userId: string): Promise<ClientMap[]> {
  const supabase = getSupabase();
  const { data: memberships, error: membershipError } = await supabase
    .from("map_members")
    .select("map_id")
    .eq("user_id", userId);
  if (membershipError) throw new Error(membershipError.message);
  const sharedIds = (memberships ?? []).map((row) => String(row.map_id));
  const { data, error } = await supabase
    .from("maps")
    .select("*")
    .or(ownMapsFilter(userId, sharedIds))
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((row) => mapFromRow(row));
}

/** Where and what every saved place on these maps is, for listing cities and what each one holds. */
export async function listPlacePoints(mapIds: string[]): Promise<PlacePoint[]> {
  if (mapIds.length === 0) return [];
  const { data, error } = await getSupabase().from("places").select("map_id, lat, lng, tags").in("map_id", mapIds).order("id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((row) => ({
    mapId: String(row.map_id),
    lat: Number(row.lat),
    lng: Number(row.lng),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
  }));
}

const PROPOSAL_KINDS: ProposalKind[] = ["generate", "regenerate", "swap"];
const PROPOSAL_STATUSES: ProposalStatus[] = ["pending", "accepted", "discarded", "failed"];

function proposalFromRow(row: Row): PlanProposalRecord {
  const kind = text(row.kind);
  const status = text(row.status);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    createdBy: String(row.created_by),
    kind: PROPOSAL_KINDS.includes(kind as ProposalKind) ? (kind as ProposalKind) : "generate",
    status: PROPOSAL_STATUSES.includes(status as ProposalStatus) ? (status as ProposalStatus) : "pending",
    input: row.input && typeof row.input === "object" ? (row.input as Record<string, unknown>) : {},
    result: (row.result ?? { summary: "", notices: [], days: [], unplaced: [], swap: null }) as PlanProposalRecord["result"],
    model: text(row.model),
    createdAt: String(row.created_at),
    decidedAt: text(row.decided_at),
  };
}

export async function resolvePublicMapIdBySlug(slug: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("maps")
    .select("id")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.id) return String(data.id);
  return (await loadSharedVersion(slug))?.map.id ?? null;
}

/** A version someone shared of a private map, found by its id or link name. */
async function loadSharedVersion(key: string): Promise<AtlasSnapshot | null> {
  const { data, error } = await getSupabase().rpc("shared_map", { share_key: key });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const found = data as { map: Row; places: Row[]; lists: Row[] };
  return {
    map: mapFromRow(found.map),
    lists: found.lists.map(listFromRow),
    places: found.places.map(placeFromRow),
    days: [],
    stops: [],
    sources: [],
    notes: [],
    noteLinks: [],
    legs: [],
    pendingProposal: null,
  };
}

/** This person's own questions to an assistant about a map, and the places it saved for them. */
export async function loadSearchEvents(mapId: string, userId: string): Promise<SearchEvent[]> {
  const { data, error } = await getSupabase()
    .from("ai_events")
    .select("kind, tool_name, metadata, created_at")
    .eq("map_id", mapId)
    .eq("user_id", userId)
    .or("kind.eq.prompt_launched,tool_name.in.(add_place,bulk_add_places,add_place_source)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((row) => ({
    kind: String(row.kind),
    toolName: typeof row.tool_name === "string" ? row.tool_name : null,
    metadata: row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : null,
    createdAt: String(row.created_at),
  }));
}

export async function loadAtlasSnapshot(mapId: string): Promise<AtlasSnapshot> {
  const supabase = getSupabase();
  const { data: mapRow, error: mapError } = await supabase.from("maps").select("*").eq("id", mapId).maybeSingle();
  if (mapError) throw new Error(mapError.message);
  if (!mapRow) {
    const shared = await loadSharedVersion(mapId);
    if (shared) return shared;
    throw new Error("Map not found.");
  }

  const clientMap = mapFromRow(mapRow as Row);

  const [listsRes, placesRes, daysRes] = await Promise.all([
    supabase.from("lists").select("*").eq("map_id", mapId),
    supabase.from("places").select("*").eq("map_id", mapId),
    supabase.from("trip_days").select("*").eq("map_id", mapId),
  ]);
  if (listsRes.error) throw new Error(listsRes.error.message);
  if (placesRes.error) throw new Error(placesRes.error.message);
  if (daysRes.error) throw new Error(daysRes.error.message);

  const days = ((daysRes.data ?? []) as Row[]).map(dayFromRow).sort((a, b) => a.dayNumber - b.dayNumber);
  const dayIds = days.map((day) => day.id);
  let stops: ItineraryStopRecord[] = [];
  if (dayIds.length > 0) {
    const stopsRes = await supabase.from("itinerary_stops").select("*").in("day_id", dayIds);
    if (stopsRes.error) throw new Error(stopsRes.error.message);
    stops = ((stopsRes.data ?? []) as Row[]).map(stopFromRow).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  const lists = ((listsRes.data ?? []) as Row[]).map(listFromRow).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const places = ((placesRes.data ?? []) as Row[]).map(placeFromRow);
  const placeIds = places.map((place) => place.id);

  const [sourcesRes, notesRes] = await Promise.all([
    supabase.from("place_sources").select("*").eq("map_id", mapId),
    placeIds.length > 0
      ? supabase.from("place_notes").select("*").in("place_id", placeIds)
      : Promise.resolve({ data: [] as Row[], error: null }),
  ]);
  if (sourcesRes.error) throw new Error(sourcesRes.error.message);
  if (notesRes.error) throw new Error(notesRes.error.message);

  const sources = ((sourcesRes.data ?? []) as Row[]).map(sourceFromRow);
  const notes = ((notesRes.data ?? []) as Row[]).map(noteFromRow);
  let noteLinks: NoteSourceLink[] = [];
  const noteIds = notes.map((note) => note.id);
  if (noteIds.length > 0) {
    const linksRes = await supabase.from("note_sources").select("*").in("note_id", noteIds);
    if (linksRes.error) throw new Error(linksRes.error.message);
    noteLinks = ((linksRes.data ?? []) as Row[]).map((row) => ({
      noteId: String(row.note_id),
      sourceId: String(row.source_id),
    }));
  }

  const proposalRes = await supabase
    .from("plan_proposals")
    .select("*")
    .eq("map_id", mapId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (proposalRes.error && !proposalRes.error.message.includes("plan_proposals")) {
    throw new Error(proposalRes.error.message);
  }
  const pendingProposal = proposalRes.data ? proposalFromRow(proposalRes.data as Row) : null;

  return {
    map: clientMap,
    lists,
    places,
    days,
    stops,
    sources,
    notes,
    noteLinks,
    legs: [],
    pendingProposal,
  };
}

export function statsForSnapshot(snapshot: AtlasSnapshot, mapCount: number): OwnerStats {
  const places = snapshot.places;
  const visited = places.filter((place) => place.visited);
  const cityKey = (snapshot.map.destination?.trim() || snapshot.map.title.trim()).toLowerCase();
  return {
    maps: mapCount,
    cities: cityKey ? 1 : 0,
    places: places.length,
    visited: visited.length,
    favorites: places.filter((place) => place.isFavorite).length,
  };
}