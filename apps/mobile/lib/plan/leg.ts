import type { AtlasSnapshot, ItineraryStopRecord, PlaceRecord } from "@via-mx/shared/domain/types";

export function pointKey(id: string | null | undefined, lat: number, lng: number): string {
  if (id) return `p:${id}`;
  return `g:${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function legFor(
  snapshot: AtlasSnapshot,
  day: AtlasSnapshot["days"][number],
  stops: ItineraryStopRecord[],
  places: Map<string, PlaceRecord>,
  index: number,
) {
  const place = places.get(stops[index]?.placeId ?? "");
  if (!place || (index === 0 && (day.baseLat == null || day.baseLng == null))) return null;
  const previousPlace = index > 0 ? places.get(stops[index - 1]!.placeId) : null;
  const origin = previousPlace
    ? { id: previousPlace.id, lat: previousPlace.lat, lng: previousPlace.lng }
    : day.baseLat != null && day.baseLng != null
      ? { id: day.basePlaceId, lat: day.baseLat, lng: day.baseLng }
      : null;
  if (!origin) return null;
  const mode = stops[index]!.travelMode;
  const hit = snapshot.legs.find(
    (leg) =>
      leg.originKey === pointKey(origin.id, origin.lat, origin.lng) &&
      leg.destKey === pointKey(place.id, place.lat, place.lng) &&
      (!mode || leg.travelMode === mode),
  );
  if (!hit && stops[index]!.travelFromPrevMin == null) return null;
  return {
    minutes: hit ? Math.max(1, Math.round(hit.durationS / 60)) : stops[index]!.travelFromPrevMin ?? 0,
    mode: hit?.travelMode ?? stops[index]!.travelMode ?? "walking",
    estimated: hit ? hit.source === "estimate" : true,
  };
}