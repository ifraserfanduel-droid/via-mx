import type { ClientMap } from "@via-mx/shared/domain/types";

type GroupedMap = Pick<ClientMap, "id" | "kind" | "title" | "destination" | "startDate" | "endDate" | "tripBrief">;
type TripDates = { startDate?: string | null; endDate?: string | null };
export type TripStatus = "now" | "planning" | "done";
export type TripCity = { name: string; mapId: string; tripTitle: string };

/** Dates are ISO days, so they compare as text. A trip with no dates is still being planned. */
export function tripStatus(trip: TripDates, today: string): TripStatus {
  const end = trip.endDate ?? trip.startDate;
  if (end && end < today) return "done";
  return trip.startDate && trip.startDate <= today ? "now" : "planning";
}

const STATUS_ORDER: TripStatus[] = ["now", "planning", "done"];

/** Current trip first, then the soonest planned one, then the most recent finished one. */
export function sortTrips<T extends TripDates>(trips: readonly T[], today: string): T[] {
  return [...trips].sort((a, b) => {
    const status = tripStatus(a, today);
    const byStatus = STATUS_ORDER.indexOf(status) - STATUS_ORDER.indexOf(tripStatus(b, today));
    if (byStatus) return byStatus;
    if (status === "done") return (b.endDate ?? b.startDate ?? "").localeCompare(a.endDate ?? a.startDate ?? "");
    return (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999");
  });
}

const cityKey = (name: string) => name.trim().toLowerCase();

/** Places you go on trips that do not have a city map of their own. */
export function citiesFromTrips(maps: readonly GroupedMap[]): TripCity[] {
  const seen = new Set(
    maps.filter((map) => map.kind === "hometown").flatMap((map) => [cityKey(map.destination ?? ""), cityKey(map.title)]),
  );
  const cities: TripCity[] = [];
  for (const trip of maps.filter((map) => map.kind === "trip")) {
    const stops = (trip.tripBrief.stops ?? []).map((stop) => stop.name);
    for (const name of stops.length ? stops : [trip.destination ?? ""]) {
      const key = cityKey(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      cities.push({ name: name.trim(), mapId: trip.id, tripTitle: trip.title });
    }
  }
  return cities;
}
