import type { TripBrief, TripDayRecord } from "@/lib/domain/types";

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

/** Rough zone from longitude. Tulum (-87.45) is Etc/GMT+6, which is UTC−6. */
export function tripTimeZone(lng: number): string {
  const offset = Math.max(-12, Math.min(14, Math.round(lng / 15)));
  if (offset === 0) return "Etc/GMT";
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

export function tripTodayIso(lng: number, now = new Date()): string {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: tripTimeZone(lng),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return formatted;
}

export type TodayKind = "today" | "next" | "last" | "empty";

export function choosePlanDay<T extends { id: string; date: string | null; dayNumber: number }>(
  days: T[],
  today: string,
): { day: T | null; kind: TodayKind } {
  const ordered = [...days].sort((a, b) => a.dayNumber - b.dayNumber);
  if (ordered.length === 0) return { day: null, kind: "empty" };
  const dated = ordered.filter((day) => isIsoDate(day.date));
  const match = dated.find((day) => day.date === today);
  if (match) return { day: match, kind: "today" };
  const upcoming = dated.find((day) => (day.date ?? "") > today);
  if (upcoming) return { day: upcoming, kind: "next" };
  const past = [...dated].reverse().find((day) => (day.date ?? "") < today);
  if (past) return { day: past, kind: "last" };
  return { day: ordered[0], kind: "next" };
}

export function weekdayIndex(date: string): number | null {
  if (!isIsoDate(date)) return null;
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function weekdayName(date: string): string | null {
  const index = weekdayIndex(date);
  if (index == null) return null;
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][index] ?? null;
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
