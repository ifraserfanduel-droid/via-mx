import type {
  ItineraryStopRecord,
  ListRecord,
  MapRecord,
  PlaceRecord,
  TripDayRecord,
} from "@via-mx/shared/domain/types";

type Row = Record<string, unknown>;

export function mapToRow(map: MapRecord | (Partial<MapRecord> & { id: string })): Row {
  return {
    ...(map.id ? { id: map.id } : {}),
    ...(map.ownerId ? { owner_id: map.ownerId } : {}),
    ...(map.title !== undefined ? { title: map.title } : {}),
    ...(map.slug !== undefined ? { slug: map.slug } : {}),
    ...(map.kind !== undefined ? { kind: map.kind } : {}),
    ...(map.destination !== undefined ? { destination: map.destination } : {}),
    ...(map.description !== undefined ? { description: map.description } : {}),
    ...(map.startDate !== undefined ? { start_date: map.startDate } : {}),
    ...(map.endDate !== undefined ? { end_date: map.endDate } : {}),
    ...(map.coverEmoji !== undefined ? { cover_emoji: map.coverEmoji } : {}),
    ...(map.isPublic !== undefined ? { is_public: map.isPublic } : {}),
    ...(map.shareScope !== undefined ? { share_scope: map.shareScope } : {}),
    ...(map.centerLat !== undefined ? { center_lat: map.centerLat } : {}),
    ...(map.centerLng !== undefined ? { center_lng: map.centerLng } : {}),
    ...(map.countryCode !== undefined ? { country_code: map.countryCode } : {}),
    ...(map.tripBrief !== undefined ? { trip_brief: map.tripBrief } : {}),
    ...(map.planSettings !== undefined ? { plan_settings: map.planSettings } : {}),
    ...(map.isEverywhere ? { is_everywhere: true } : {}),
    ...(map.createdAt !== undefined ? { created_at: map.createdAt } : {}),
    ...(map.updatedAt !== undefined ? { updated_at: map.updatedAt } : {}),
  };
}

export function listToRow(list: ListRecord): Row {
  return {
    id: list.id,
    map_id: list.mapId,
    name: list.name,
    emoji: list.emoji,
    color: list.color,
    description: list.description,
    sort_order: list.sortOrder,
    created_at: list.createdAt,
  };
}

export function placeToRow(place: PlaceRecord): Row {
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
    composition: place.composition,
    opening_periods: place.openingPeriods,
    hours_fetched_at: place.hoursFetchedAt,
    created_at: place.createdAt,
    updated_at: place.updatedAt,
  };
}

export function placePatchToRow(patch: Partial<PlaceRecord> & { updatedAt?: string }): Row {
  const row: Row = {};
  if ("listId" in patch) row.list_id = patch.listId;
  if ("name" in patch && patch.name !== undefined) row.name = patch.name;
  if ("personalNotes" in patch) row.personal_notes = patch.personalNotes;
  if ("researchNotes" in patch) row.research_notes = patch.researchNotes;
  if ("tags" in patch && patch.tags !== undefined) row.tags = patch.tags;
  if ("icon" in patch) row.icon = patch.icon;
  if ("visited" in patch && patch.visited !== undefined) row.visited = patch.visited;
  if ("visitedOn" in patch) row.visited_on = patch.visitedOn;
  if ("isFavorite" in patch && patch.isFavorite !== undefined) row.is_favorite = patch.isFavorite;
  if ("priceLevel" in patch) row.price_level = patch.priceLevel;
  if (patch.updatedAt) row.updated_at = patch.updatedAt;
  return row;
}

export function dayToRow(day: TripDayRecord): Row {
  return {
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
  };
}

export function stopToRow(stop: ItineraryStopRecord): Row {
  return {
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
  };
}