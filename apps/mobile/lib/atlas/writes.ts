import type { KeptPlace } from "@via-mx/shared/domain/trip-places";
import { DomainError } from "@via-mx/shared/domain/errors";
import { nowIso } from "@via-mx/shared/domain/text";
import type { ItineraryStopRecord, ListRecord, MapRecord, PlaceRecord, TripDayRecord } from "@via-mx/shared/domain/types";

import { dayToRow, listToRow, mapToRow, placePatchToRow, placeToRow, stopToRow } from "@/lib/atlas/db-rows";
import { getSupabase } from "@/lib/supabase";

function fail(error: { message: string } | null): void {
  if (error) throw new DomainError("DATABASE", error.message);
}

export async function touchMapUpdated(mapId: string, ownerId: string): Promise<void> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("maps")
    .update({ updated_at: nowIso() })
    .eq("id", mapId)
    .eq("owner_id", ownerId)
    .select("id");
  fail(error);
  if (!data?.length) {
    const { error: sharedError } = await supabase.from("maps").update({ updated_at: nowIso() }).eq("id", mapId);
    fail(sharedError);
  }
}

export async function insertMap(map: MapRecord): Promise<void> {
  const { error } = await getSupabase().from("maps").insert(mapToRow(map));
  fail(error);
}

export async function deleteMap(ownerId: string, mapId: string): Promise<void> {
  const { data, error } = await getSupabase().from("maps").delete().eq("id", mapId).eq("owner_id", ownerId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Map not found.");
}

export async function patchMap(ownerId: string, mapId: string, patch: Partial<MapRecord>): Promise<void> {
  const { data, error } = await getSupabase()
    .from("maps")
    .update(mapToRow({ id: mapId, ...patch }))
    .eq("id", mapId)
    .eq("owner_id", ownerId)
    .select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Map not found.");
}

export async function insertList(list: ListRecord): Promise<void> {
  const { error } = await getSupabase().from("lists").insert(listToRow(list));
  fail(error);
}

export async function patchList(listId: string, patch: Partial<ListRecord>): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.emoji !== undefined) row.emoji = patch.emoji;
  if (patch.color !== undefined) row.color = patch.color;
  if (patch.description !== undefined) row.description = patch.description;
  const { data, error } = await getSupabase().from("lists").update(row).eq("id", listId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "List not found.");
}

export async function insertPlace(place: PlaceRecord): Promise<void> {
  const { error } = await getSupabase().from("places").insert(placeToRow(place));
  fail(error);
}

export async function patchPlace(placeId: string, patch: Partial<PlaceRecord>): Promise<void> {
  const { data, error } = await getSupabase().from("places").update(placePatchToRow(patch)).eq("id", placeId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Place not found.");
}

export async function linkPlaceRows(mapId: string, placeIds: string[]): Promise<void> {
  const { error } = await getSupabase()
    .from("trip_places")
    .upsert(placeIds.map((placeId) => ({ map_id: mapId, place_id: placeId })), { onConflict: "map_id,place_id", ignoreDuplicates: true });
  fail(error);
}

export async function unlinkPlaceRow(mapId: string, placeId: string): Promise<void> {
  const { data, error } = await getSupabase().from("trip_places").delete().eq("map_id", mapId).eq("place_id", placeId).select("place_id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "That place is no longer on this trip.");
}

/** Files places the trip's owner just added in their city. Does nothing on a server that can't link places yet. */
export async function fileTripPlaceRows(mapId: string, placeIds: string[]): Promise<void> {
  const { error } = await getSupabase().rpc("file_trip_places", { p_map_id: mapId, p_place_ids: placeIds });
  if (error?.code !== "PGRST202") fail(error);
}

/** Saves someone else's place from a trip to your own city, or Everywhere if you have none there. */
export async function keepTripPlace(mapId: string, placeId: string): Promise<KeptPlace> {
  const { data, error } = await getSupabase().rpc("keep_trip_place", { p_map_id: mapId, p_place_id: placeId });
  fail(error);
  return data as KeptPlace;
}

export async function shareTripNotes(mapId: string, placeId: string, share: boolean): Promise<void> {
  const { data, error } = await getSupabase().from("trip_places").update({ share_notes: share }).eq("map_id", mapId).eq("place_id", placeId).select("place_id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "That place is no longer on this trip.");
}

/** Saves your own note. False on a server that still keeps notes on the place. */
export async function saveMyNote(placeId: string, body: string | null, shared: boolean | null = null): Promise<boolean> {
  const { error } = await getSupabase().rpc("set_my_place_note", { p_place_id: placeId, p_body: body, p_shared: shared });
  if (error?.code === "PGRST202") return false;
  fail(error);
  return true;
}

export async function deletePlaceRow(placeId: string): Promise<void> {
  const { data, error } = await getSupabase().from("places").delete().eq("id", placeId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Place not found.");
}

export async function insertDay(day: TripDayRecord): Promise<void> {
  const { error } = await getSupabase().from("trip_days").insert(dayToRow(day));
  fail(error);
}

export async function patchDay(dayId: string, day: TripDayRecord): Promise<void> {
  const { data, error } = await getSupabase().from("trip_days").update(dayToRow(day)).eq("id", dayId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Trip day not found.");
}

export async function deleteDayRow(dayId: string): Promise<void> {
  const { data, error } = await getSupabase().from("trip_days").delete().eq("id", dayId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Trip day not found.");
}

export async function insertStop(stop: ItineraryStopRecord): Promise<void> {
  const { error } = await getSupabase().from("itinerary_stops").insert(stopToRow(stop));
  fail(error);
}

export async function deleteStopRow(stopId: string): Promise<void> {
  const { data, error } = await getSupabase().from("itinerary_stops").delete().eq("id", stopId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Stop not found.");
}

export async function patchStop(stopId: string, patch: Partial<ItineraryStopRecord>): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.timeLabel !== undefined) row.time_label = patch.timeLabel;
  if (patch.notes !== undefined) row.notes = patch.notes;
  if (patch.plannedStart !== undefined) row.planned_start = patch.plannedStart;
  if (patch.travelMode !== undefined) row.travel_mode = patch.travelMode;
  if (patch.locked !== undefined) row.locked = patch.locked;
  if (patch.durationMin !== undefined) row.duration_min = patch.durationMin;
  if (Object.keys(row).length === 0) return;
  const { data, error } = await getSupabase().from("itinerary_stops").update(row).eq("id", stopId).select("id");
  fail(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Stop not found.");
}

export async function setStopOrder(dayId: string, orderedIds: string[]): Promise<void> {
  const supabase = getSupabase();
  for (const [index, id] of orderedIds.entries()) {
    const { error } = await supabase.from("itinerary_stops").update({ sort_order: index }).eq("id", id).eq("day_id", dayId);
    fail(error);
  }
}