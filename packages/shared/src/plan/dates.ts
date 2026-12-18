import type { TripBrief, TripDayRecord } from "../domain/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function isIsoDate(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

export function expandDates(start: string, end: string): string[] {
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) return [];
  const dates: string[] = [];
  let cursor = Date.parse(`${start}T12:00:00Z`);
  const last = Date.parse(`${end}T12:00:00Z`);
  while (cursor <= last && dates.length < 60) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
    cursor += DAY_MS;
  }
  return dates;
}

export interface NightBase {
  name: string | null;
  placeId: string | null;
  lat: number | null;
  lng: number | null;
}

export function baseForDate(date: string, brief: TripBrief | null | undefined): NightBase {
  const stops = brief?.stops ?? [];
  const match = stops.find((stop) => {
    const start = stop.startDate;
    const end = stop.endDate ?? stop.startDate;
    if (!start) return false;
    return date >= start && (!end || date <= end);
  });
  if (match?.stayName || (match?.lat != null && match.lng != null)) {
    return {
      name: match.stayName ?? match.name ?? null,
      placeId: null,
      lat: match.lat ?? null,
      lng: match.lng ?? null,
    };
  }
  if (brief?.stayName || (brief?.stayLat != null && brief.stayLng != null)) {
    return {
      name: brief.stayName ?? brief.stayArea ?? null,
      placeId: null,
      lat: brief.stayLat ?? null,
      lng: brief.stayLng ?? null,
    };
  }
  return { name: null, placeId: null, lat: null, lng: null };
}

export function dayIsOutside(day: Pick<TripDayRecord, "date">, start: string | null, end: string | null): boolean {
  if (!isIsoDate(day.date) || !isIsoDate(start) || !isIsoDate(end)) return false;
  return day.date < start || day.date > end;
}