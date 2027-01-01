import "server-only";

import { personNoteFromRow } from "@via-mx/shared/domain/place-notes";

import type { KeptPlace, LinkedTripPlace } from "@via-mx/shared/domain/trip-places";
import type { SupabaseClient } from "@supabase/supabase-js";

import { DomainError } from "@/lib/domain/errors";
import type {
  AtlasRepository,
  DayPatch,
  ListPatch,
  MapPatch,
  PlacePatch,
  StopPatch,
} from "@/lib/domain/repository";
import { photoRefsFromJson } from "@/lib/google/photo-refs";
import { dayFromParts, readPlanSettings, stopFromParts } from "@/lib/plan/records";
import { parseComposition } from "@/lib/places/composition";
import { supabasePlanStore, noteFromRow, sourceFromRow } from "@/lib/supabase/plan-store";
import { normalizeIcon, normalizeTags, toPriceLevel } from "@/lib/places/taxonomy";
import { normalizeTripBrief } from "@/lib/profile/model";
import type {
  ApiKeyPublic,
  ItineraryStopRecord,
  ListRecord,
  MapRecord,
  PlaceRecord,
  StoredApiKey,
  TripDayRecord,
} from "@/lib/domain/types";

type Row = Record<string, unknown>;

function fail(error: { message: string } | null): void {
  if (error) throw new DomainError("DATABASE", error.message);
}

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

export function mapFromRow(row: Row): MapRecord {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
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
    tripBrief: normalizeTripBrief(row.trip_brief),
    planSettings: readPlanSettings(row.plan_settings),
    isEverywhere: bool(row.is_everywhere),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listFromRow(row: Row): ListRecord {
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    name: String(row.name),
    emoji: String(row.emoji),
    color: String(row.color),
    description: text(row.description),
    sortOrder: num(row.sort_order) ?? 0,
    createdAt: String(row.created_at),
  };
}

export function placeFromRow(row: Row): PlaceRecord {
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
    priceLevel: toPriceLevel(row.price_level),
    weekdayHours: strings(row.weekday_hours),
    openNow: row.open_now == null ? null : bool(row.open_now),
    website: text(row.website),
    phone: text(row.phone),
    googleMapsUrl: text(row.google_maps_url),
    researchNotes: text(row.research_notes),
    personalNotes: text(row.personal_notes),
    icon: normalizeIcon(text(row.icon)),
    tags: normalizeTags(strings(row.tags)),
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
    ...dayFromParts(row),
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
    ...stopFromParts(row),
  };
}

function keyFromRow(row: Row): ApiKeyPublic {
  return {
    id: String(row.id),
    label: String(row.label),
    keyPrefix: String(row.key_prefix),
    createdAt: String(row.created_at),
    lastUsedAt: text(row.last_used_at),
    revokedAt: text(row.revoked_at),
  };
}

function mapToRow(map: MapRecord): Row {
  return {
    id: map.id,
    owner_id: map.ownerId,
    title: map.title,
    slug: map.slug,
    kind: map.kind,
    destination: map.destination,
    description: map.description,
    start_date: map.startDate,
    end_date: map.endDate,
    cover_emoji: map.coverEmoji,
    is_public: map.isPublic,
    share_scope: map.shareScope,
    center_lat: map.centerLat,
    center_lng: map.centerLng,
    trip_brief: map.tripBrief ?? {},
    plan_settings: map.planSettings ?? {},
    ...(map.isEverywhere ? { is_everywhere: true } : {}),
    created_at: map.createdAt,
    updated_at: map.updatedAt,
  };
}

function assign(row: Row, key: string, value: unknown, present: boolean) {
  if (present) row[key] = value;
}

function linkedFromRow(row: Row): LinkedTripPlace {
  return {
    // Which list it is on belongs to the city, so the trip finds one by name instead.
    place: { ...placeFromRow(row.place as Row), listId: "" },
    list: row.list as LinkedTripPlace["list"],
    mine: Boolean(row.mine),
    shareNotes: Boolean(row.share_notes),
  };
}

/** `actingFor` is the person an admin client works for. Their trips then follow the same rules as in the apps. */
export function createSupabaseRepository(client: SupabaseClient, actingFor?: string): AtlasRepository {
  /** Null when this server can't link places yet. */
  async function asPerson(action: string, mapId: string | null, placeIds: string[] = []): Promise<unknown> {
    const { data, error } = await client.rpc("trip_places_for", { p_user: actingFor, p_action: action, p_map_id: mapId, p_place_ids: placeIds });
    if (error?.code === "PGRST202") return null;
    fail(error);
    return data;
  }
  return {
    async listMaps(ownerId) {
      const { data, error } = await client.from("maps").select("*").eq("owner_id", ownerId);
      fail(error);
      return ((data ?? []) as Row[]).map(mapFromRow);
    },
    async getMapForOwner(ownerId, mapId) {
      const { data, error } = await client
        .from("maps")
        .select("*")
        .eq("id", mapId)
        .eq("owner_id", ownerId)
        .maybeSingle();
      fail(error);
      return data ? mapFromRow(data as Row) : null;
    },
    async getMapById(mapId) {
      const { data, error } = await client.from("maps").select("*").eq("id", mapId).maybeSingle();
      fail(error);
      return data ? mapFromRow(data as Row) : null;
    },
    async getMapBySlug(slug) {
      const { data, error } = await client.from("maps").select("*").eq("slug", slug).maybeSingle();
      fail(error);
      return data ? mapFromRow(data as Row) : null;
    },
    async slugTaken(slug) {
      const { data, error } = await client.from("maps").select("id").eq("slug", slug).maybeSingle();
      fail(error);
      return Boolean(data);
    },
    async insertMap(map) {
      const { error } = await client.from("maps").insert(mapToRow(map));
      fail(error);
    },
    async patchMap(ownerId, mapId, patch: MapPatch) {
      const row: Row = {};
      assign(row, "title", patch.title, "title" in patch);
      assign(row, "slug", patch.slug, "slug" in patch);
      assign(row, "kind", patch.kind, "kind" in patch);
      assign(row, "destination", patch.destination, "destination" in patch);
      assign(row, "description", patch.description, "description" in patch);
      assign(row, "start_date", patch.startDate, "startDate" in patch);
      assign(row, "end_date", patch.endDate, "endDate" in patch);
      assign(row, "cover_emoji", patch.coverEmoji, "coverEmoji" in patch);
      assign(row, "is_public", patch.isPublic, "isPublic" in patch);
      assign(row, "share_scope", patch.shareScope, "shareScope" in patch);
      assign(row, "center_lat", patch.centerLat, "centerLat" in patch);
      assign(row, "center_lng", patch.centerLng, "centerLng" in patch);
      assign(row, "trip_brief", patch.tripBrief, "tripBrief" in patch);
      assign(row, "plan_settings", patch.planSettings, "planSettings" in patch);
      assign(row, "updated_at", patch.updatedAt, "updatedAt" in patch);
      const { data, error } = await client
        .from("maps")
        .update(row)
        .eq("id", mapId)
        .eq("owner_id", ownerId)
        .select("*")
        .maybeSingle();
      fail(error);
      return data ? mapFromRow(data as Row) : null;
    },
    async deleteMap(ownerId, mapId) {
      const { data, error } = await client
        .from("maps")
        .delete()
        .eq("id", mapId)
        .eq("owner_id", ownerId)
        .select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async listsForMap(mapId) {
      const { data, error } = await client.from("lists").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(listFromRow);
    },
    async getList(listId) {
      const { data, error } = await client.from("lists").select("*").eq("id", listId).maybeSingle();
      fail(error);
      return data ? listFromRow(data as Row) : null;
    },
    async insertList(list) {
      const { error } = await client.from("lists").insert({
        id: list.id,
        map_id: list.mapId,
        name: list.name,
        emoji: list.emoji,
        color: list.color,
        description: list.description,
        sort_order: list.sortOrder,
        created_at: list.createdAt,
      });
      fail(error);
    },
    async patchList(listId, patch: ListPatch) {
      const row: Row = {};
      assign(row, "name", patch.name, "name" in patch);
      assign(row, "emoji", patch.emoji, "emoji" in patch);
      assign(row, "color", patch.color, "color" in patch);
      assign(row, "description", patch.description, "description" in patch);
      assign(row, "sort_order", patch.sortOrder, "sortOrder" in patch);
      const { data, error } = await client.from("lists").update(row).eq("id", listId).select("*").maybeSingle();
      fail(error);
      return data ? listFromRow(data as Row) : null;
    },
    async deleteList(listId) {
      const { data, error } = await client.from("lists").delete().eq("id", listId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async placesForMap(mapId) {
      const { data, error } = await client.from("places").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(placeFromRow);
    },
    async placesForOwner(ownerId, filter) {
      const maps = await this.listMaps(ownerId);
      const ids = maps.map((map) => map.id).filter((id) => !filter?.mapId || id === filter.mapId);
      if (ids.length === 0) return [];
      let query = client.from("places").select("*").in("map_id", ids);
      if (filter?.visitedOnly) query = query.eq("visited", true);
      const { data, error } = await query;
      fail(error);
      return ((data ?? []) as Row[]).map(placeFromRow);
    },
    async getPlace(placeId) {
      const { data, error } = await client.from("places").select("*").eq("id", placeId).maybeSingle();
      fail(error);
      return data ? placeFromRow(data as Row) : null;
    },
    async insertPlace(place: PlaceRecord) {
      const { error } = await client.from("places").insert(placeToRow(place));
      fail(error);
    },
    async patchPlace(placeId, patch: PlacePatch) {
      const row = placePatchToRow(patch);
      const { data, error } = await client.from("places").update(row).eq("id", placeId).select("*").maybeSingle();
      fail(error);
      return data ? placeFromRow(data as Row) : null;
    },
    async deletePlace(placeId) {
      const { data, error } = await client.from("places").delete().eq("id", placeId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async linkedPlaces(mapId) {
      if (actingFor) return ((await asPerson("list", mapId)) as Row[] | null)?.map(linkedFromRow) ?? null;
      const { data, error } = await client.rpc("linked_trip_places", { p_map_id: mapId });
      // The first code is a server that can't link places yet, the second a signed-out visitor to one.
      if (error?.code === "PGRST202" || error?.code === "42501") return null;
      fail(error);
      return ((data ?? []) as Row[]).map(linkedFromRow);
    },
    async canLinkPlaces() {
      return actingFor ? (await asPerson("ready", null)) === true : false;
    },
    async placeOnSharedTrip(placeId) {
      const row = actingFor ? ((await asPerson("find", null, [placeId])) as Row | null) : null;
      return row ? linkedFromRow(row) : null;
    },
    async tripsUsingPlaces(placeIds) {
      return actingFor && placeIds.length > 0 ? (((await asPerson("uses", null, placeIds)) as string[] | null) ?? []) : [];
    },
    async linkPlaces(mapId, placeIds) {
      if (actingFor) {
        if ((await asPerson("link", mapId, placeIds)) === null) throw new DomainError("INVALID", "Saved places can't be used on trips yet.");
        return;
      }
      const { error } = await client
        .from("trip_places")
        .upsert(placeIds.map((placeId) => ({ map_id: mapId, place_id: placeId })), { onConflict: "map_id,place_id", ignoreDuplicates: true });
      fail(error);
    },
    async unlinkPlace(mapId, placeId) {
      if (actingFor) return Number(await asPerson("unlink", mapId, [placeId])) > 0;
      const { data, error } = await client.from("trip_places").delete().eq("map_id", mapId).eq("place_id", placeId).select("place_id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async fileTripPlaces(mapId, placeIds) {
      if (actingFor) return ((await asPerson("file", mapId, placeIds)) ?? {}) as Record<string, string>;
      const { data, error } = await client.rpc("file_trip_places", { p_map_id: mapId, p_place_ids: placeIds });
      if (error?.code === "PGRST202") return {};
      fail(error);
      return (data ?? {}) as Record<string, string>;
    },
    async keepTripPlace(mapId, placeId) {
      const { data, error } = await client.rpc("keep_trip_place", { p_map_id: mapId, p_place_id: placeId });
      fail(error);
      return data as KeptPlace;
    },
    async shareTripNotes(mapId, placeId, share) {
      const { data, error } = await client.from("trip_places").update({ share_notes: share }).eq("map_id", mapId).eq("place_id", placeId).select("place_id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async tripsUsing(target) {
      const uses = client.from("trip_places").select("maps(title), places!inner(map_id)");
      const { data, error } = await ("placeId" in target ? uses.eq("place_id", target.placeId) : uses.eq("places.map_id", target.mapId));
      // The table is missing until this server can link places.
      if (error?.code === "PGRST205") return [];
      fail(error);
      return ((data ?? []) as unknown as { maps: { title: string } | null }[]).flatMap((row) => (row.maps ? [row.maps.title] : []));
    },
    async tripPlacePhotos(placeId) {
      const { data, error } = await client.rpc("trip_place_photos", { p_place_id: placeId });
      if (error?.code === "PGRST202") return null;
      fail(error);
      if (!data) return null;
      const row = data as Row;
      return { googlePlaceId: row.google_place_id == null ? null : String(row.google_place_id), photoRefs: photoRefsFromJson(row.photo_refs) };
    },
    async personNotes(mapIds, userId) {
      if (mapIds.length === 0) return [];
      const { data, error } = await client.rpc("place_notes_seen", { p_map_ids: mapIds, p_user: userId });
      if (error?.code === "PGRST202") return [];
      fail(error);
      return ((data ?? []) as Row[]).map(personNoteFromRow);
    },
    async setPersonNote(placeId, userId, body, shared) {
      const { error } = await client.rpc("set_my_place_note", { p_place_id: placeId, p_body: body, p_shared: shared ?? null, p_user: userId });
      if (error?.code === "PGRST202") return false;
      fail(error);
      return true;
    },
    async provenanceForPlaces(placeIds) {
      if (placeIds.length === 0) return { sources: [], notes: [], noteLinks: [] };
      const [sources, notes, links] = await Promise.all([
        client.from("place_sources").select("*").in("place_id", placeIds),
        client.from("place_notes").select("*").in("place_id", placeIds),
        client.from("note_sources").select("note_id, source_id, place_notes!inner(place_id)").in("place_notes.place_id", placeIds),
      ]);
      for (const { error } of [sources, notes, links]) fail(error);
      return {
        sources: ((sources.data ?? []) as Row[]).map(sourceFromRow),
        notes: ((notes.data ?? []) as Row[]).map(noteFromRow),
        noteLinks: ((links.data ?? []) as Row[]).map((row) => ({ noteId: String(row.note_id), sourceId: String(row.source_id) })),
      };
    },
    async daysForMap(mapId) {
      const { data, error } = await client.from("trip_days").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(dayFromRow);
    },
    async getDay(dayId) {
      const { data, error } = await client.from("trip_days").select("*").eq("id", dayId).maybeSingle();
      fail(error);
      return data ? dayFromRow(data as Row) : null;
    },
    async insertDay(day) {
      const { error } = await client.from("trip_days").insert({
        id: day.id,
        map_id: day.mapId,
        day_number: day.dayNumber,
        day_date: day.date,
        title: day.title,
        notes: day.notes,
        base_name: day.baseName,
        base_place_id: day.basePlaceId,
        base_lat: day.baseLat,
        base_lng: day.baseLng,
        day_start: day.dayStart,
        day_end: day.dayEnd,
      });
      fail(error);
    },
    async patchDay(dayId, patch: DayPatch) {
      const row: Row = {};
      assign(row, "day_number", patch.dayNumber, "dayNumber" in patch);
      assign(row, "day_date", patch.date, "date" in patch);
      assign(row, "title", patch.title, "title" in patch);
      assign(row, "notes", patch.notes, "notes" in patch);
      assign(row, "base_name", patch.baseName, "baseName" in patch);
      assign(row, "base_place_id", patch.basePlaceId, "basePlaceId" in patch);
      assign(row, "base_lat", patch.baseLat, "baseLat" in patch);
      assign(row, "base_lng", patch.baseLng, "baseLng" in patch);
      assign(row, "day_start", patch.dayStart, "dayStart" in patch);
      assign(row, "day_end", patch.dayEnd, "dayEnd" in patch);
      const { data, error } = await client.from("trip_days").update(row).eq("id", dayId).select("*").maybeSingle();
      fail(error);
      return data ? dayFromRow(data as Row) : null;
    },
    async deleteDay(dayId) {
      const { data, error } = await client.from("trip_days").delete().eq("id", dayId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async stopsForMap(mapId) {
      const days = await this.daysForMap(mapId);
      const ids = days.map((day) => day.id);
      if (ids.length === 0) return [];
      const { data, error } = await client.from("itinerary_stops").select("*").in("day_id", ids);
      fail(error);
      return ((data ?? []) as Row[]).map(stopFromRow);
    },
    async getStop(stopId) {
      const { data, error } = await client.from("itinerary_stops").select("*").eq("id", stopId).maybeSingle();
      fail(error);
      return data ? stopFromRow(data as Row) : null;
    },
    async insertStop(stop) {
      const { error } = await client.from("itinerary_stops").insert({
        id: stop.id,
        day_id: stop.dayId,
        place_id: stop.placeId,
        sort_order: stop.sortOrder,
        time_label: stop.timeLabel,
        notes: stop.notes,
        locked: stop.locked,
        duration_min: stop.durationMin,
        slot: stop.slot,
        planned_start: stop.plannedStart,
        travel_from_prev_min: stop.travelFromPrevMin,
        travel_mode: stop.travelMode,
        source: stop.source,
        hours_status: stop.hoursStatus,
      });
      fail(error);
    },
    async patchStop(stopId, patch: StopPatch) {
      const row: Row = {};
      assign(row, "sort_order", patch.sortOrder, "sortOrder" in patch);
      assign(row, "time_label", patch.timeLabel, "timeLabel" in patch);
      assign(row, "notes", patch.notes, "notes" in patch);
      assign(row, "locked", patch.locked, "locked" in patch);
      assign(row, "duration_min", patch.durationMin, "durationMin" in patch);
      assign(row, "slot", patch.slot, "slot" in patch);
      assign(row, "planned_start", patch.plannedStart, "plannedStart" in patch);
      assign(row, "travel_from_prev_min", patch.travelFromPrevMin, "travelFromPrevMin" in patch);
      assign(row, "travel_mode", patch.travelMode, "travelMode" in patch);
      assign(row, "source", patch.source, "source" in patch);
      assign(row, "hours_status", patch.hoursStatus, "hoursStatus" in patch);
      const { data, error } = await client
        .from("itinerary_stops")
        .update(row)
        .eq("id", stopId)
        .select("*")
        .maybeSingle();
      fail(error);
      return data ? stopFromRow(data as Row) : null;
    },
    async deleteStop(stopId) {
      const { data, error } = await client.from("itinerary_stops").delete().eq("id", stopId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async setStopOrder(dayId, orderedIds) {
      for (const [index, id] of orderedIds.entries()) {
        const { error } = await client
          .from("itinerary_stops")
          .update({ sort_order: index })
          .eq("id", id)
          .eq("day_id", dayId);
        fail(error);
      }
    },
    async listApiKeys(ownerId) {
      const { data, error } = await client
        .from("api_keys")
        .select("id, label, key_prefix, created_at, last_used_at, revoked_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false });
      fail(error);
      return ((data ?? []) as Row[]).map(keyFromRow);
    },
    async insertApiKey(key: StoredApiKey) {
      const { error } = await client.from("api_keys").insert({
        id: key.id,
        owner_id: key.ownerId,
        label: key.label,
        key_prefix: key.keyPrefix,
        key_hash: key.keyHash,
        created_at: key.createdAt,
        last_used_at: key.lastUsedAt,
        revoked_at: key.revokedAt,
      });
      fail(error);
    },
    async revokeApiKey(ownerId, keyId, revokedAt) {
      const { data, error } = await client
        .from("api_keys")
        .update({ revoked_at: revokedAt })
        .eq("id", keyId)
        .eq("owner_id", ownerId)
        .is("revoked_at", null)
        .select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async findActiveKeyByHash(hash) {
      const { data, error } = await client
        .from("api_keys")
        .select("id, owner_id")
        .eq("key_hash", hash)
        .is("revoked_at", null)
        .maybeSingle();
      fail(error);
      if (!data) return null;
      const row = data as Row;
      return { id: String(row.id), ownerId: String(row.owner_id) };
    },
    async touchApiKey(id, lastUsedAt) {
      const { error } = await client.from("api_keys").update({ last_used_at: lastUsedAt }).eq("id", id);
      fail(error);
    },
    ...supabasePlanStore(client),
  };
}

function placeToRow(place: PlaceRecord): Row {
  return {
    id: place.id,
    map_id: place.mapId,
    list_id: place.listId,
    google_place_id: place.googlePlaceId,
    name: place.name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    rating: place.rating,
    user_ratings_total: place.userRatingsTotal,
    price_level: place.priceLevel,
    weekday_hours: place.weekdayHours,
    open_now: place.openNow,
    website: place.website,
    phone: place.phone,
    google_maps_url: place.googleMapsUrl,
    research_notes: place.researchNotes,
    personal_notes: place.personalNotes,
    icon: place.icon,
    tags: place.tags,
    visited: place.visited,
    visited_on: place.visitedOn,
    is_favorite: place.isFavorite,
    added_by: place.addedBy,
    ...(place.photoRefs != null ? { photo_refs: place.photoRefs } : {}),
    ...(place.composition != null ? { composition: place.composition } : {}),
    opening_periods: place.openingPeriods,
    hours_fetched_at: place.hoursFetchedAt,
    created_at: place.createdAt,
    updated_at: place.updatedAt,
  };
}

function placePatchToRow(patch: PlacePatch): Row {
  const row: Row = {};
  assign(row, "list_id", patch.listId, "listId" in patch);
  assign(row, "google_place_id", patch.googlePlaceId, "googlePlaceId" in patch);
  assign(row, "name", patch.name, "name" in patch);
  assign(row, "address", patch.address, "address" in patch);
  assign(row, "lat", patch.lat, "lat" in patch);
  assign(row, "lng", patch.lng, "lng" in patch);
  assign(row, "rating", patch.rating, "rating" in patch);
  assign(row, "user_ratings_total", patch.userRatingsTotal, "userRatingsTotal" in patch);
  assign(row, "price_level", patch.priceLevel, "priceLevel" in patch);
  assign(row, "weekday_hours", patch.weekdayHours, "weekdayHours" in patch);
  assign(row, "open_now", patch.openNow, "openNow" in patch);
  assign(row, "website", patch.website, "website" in patch);
  assign(row, "phone", patch.phone, "phone" in patch);
  assign(row, "google_maps_url", patch.googleMapsUrl, "googleMapsUrl" in patch);
  assign(row, "research_notes", patch.researchNotes, "researchNotes" in patch);
  assign(row, "personal_notes", patch.personalNotes, "personalNotes" in patch);
  assign(row, "icon", patch.icon, "icon" in patch);
  assign(row, "tags", patch.tags, "tags" in patch);
  assign(row, "visited", patch.visited, "visited" in patch);
  assign(row, "visited_on", patch.visitedOn, "visitedOn" in patch);
  assign(row, "is_favorite", patch.isFavorite, "isFavorite" in patch);
  assign(row, "photo_refs", patch.photoRefs, "photoRefs" in patch);
  assign(row, "composition", patch.composition, "composition" in patch);
  assign(row, "opening_periods", patch.openingPeriods, "openingPeriods" in patch);
  assign(row, "hours_fetched_at", patch.hoursFetchedAt, "hoursFetchedAt" in patch);
  assign(row, "updated_at", patch.updatedAt, "updatedAt" in patch);
  return row;
}
