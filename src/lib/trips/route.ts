import type { ClientMap, TripBrief, TripType } from "@/lib/domain/types";

export const TRIP_TYPE_CARDS: { id: TripType; label: string; icon: string; hint: string }[] = [
  { id: "city", label: "City Break", icon: "city", hint: "Landmarks, museums, neighbourhoods" },
  { id: "beach", label: "Beach & Sun", icon: "beach", hint: "Coves, swims, beach clubs" },
  { id: "multi-stop", label: "Multi-Stop", icon: "route", hint: "More than one city on the way" },
  { id: "food-wine", label: "Food & Wine", icon: "wine-bar", hint: "Markets, kitchens, and a good glass" },
  { id: "family", label: "Family Trip", icon: "family", hint: "Places kids and parents both like" },
  { id: "adventure", label: "Adventure & Nature", icon: "mountain", hint: "Trails, views, the outdoors" },
  { id: "weekend", label: "Weekend Getaway", icon: "weekend", hint: "A short trip with a light pace" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function tripTypeEmoji(type: TripType | undefined): string {
  return TRIP_TYPE_CARDS.find((card) => card.id === type)?.icon ?? "luggage";
}

export function shortTripDate(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [, month, day] = iso.split("-");
  const label = MONTHS[Number(month) - 1];
  if (!label) return "";
  return `${Number(day)} ${label}`;
}

export function routeTitle(names: string[]): string {
  const clean = names.map((name) => name.trim()).filter(Boolean);
  if (clean.length === 0) return "Trip";
  if (clean.length === 1) return clean[0].slice(0, 80);
  const joined = clean.join(" → ");
  if (joined.length <= 80) return joined;
  const ends = `${clean[0]} → ${clean[clean.length - 1]}`;
  return ends.slice(0, 80);
}

export interface RoutePoint {
  key: string;
  kind: "arrive" | "stop" | "depart";
  name: string;
  dateLabel: string;
  lat?: number;
  lng?: number;
  index?: number;
}

export function routePoints(brief: TripBrief): RoutePoint[] {
  const points: RoutePoint[] = [];
  if (brief.arrival?.place) {
    points.push({
      key: "arrive",
      kind: "arrive",
      name: brief.arrival.place,
      dateLabel: shortTripDate(brief.arrival.date),
      lat: brief.arrival.lat,
      lng: brief.arrival.lng,
    });
  }
  (brief.stops ?? []).forEach((stop, index) => {
    const start = shortTripDate(stop.startDate);
    const end = shortTripDate(stop.endDate);
    const dateLabel = start && end && start !== end ? `${start} → ${end}` : start || end;
    points.push({
      key: stop.id,
      kind: "stop",
      name: stop.name,
      dateLabel,
      lat: stop.lat,
      lng: stop.lng,
      index: index + 1,
    });
  });
  if (brief.departure?.place) {
    points.push({
      key: "depart",
      kind: "depart",
      name: brief.departure.place,
      dateLabel: shortTripDate(brief.departure.date),
      lat: brief.departure.lat,
      lng: brief.departure.lng,
    });
  }
  return points;
}

export function routable(points: RoutePoint[]): { lat: number; lng: number }[] {
  const line: { lat: number; lng: number }[] = [];
  for (const point of points) {
    if (point.lat == null || point.lng == null) continue;
    const last = line[line.length - 1];
    if (last && Math.abs(last.lat - point.lat) < 0.0001 && Math.abs(last.lng - point.lng) < 0.0001) continue;
    line.push({ lat: point.lat, lng: point.lng });
  }
  return line;
}

export function pillLabel(point: RoutePoint): string {
  if (point.kind === "arrive") return `Arrive ${point.name}${point.dateLabel ? ` (${point.dateLabel})` : ""}`;
  if (point.kind === "depart") return `Fly from ${point.name}${point.dateLabel ? ` (${point.dateLabel})` : ""}`;
  return `${point.index}. ${point.name}`;
}

export function hasTripRoute(map: ClientMap): boolean {
  const brief = map.tripBrief;
  return Boolean(brief.arrival?.place || brief.departure?.place || (brief.stops && brief.stops.length > 0));
}

export interface MapStroke {
  key: string;
  points: { lat: number; lng: number }[];
  color: string;
  dashed: boolean;
  dasharray?: string;
}

export interface MapRoute {
  line: { lat: number; lng: number }[];
  markers: { key: string; name: string; lat: number; lng: number; label: string; glyph?: "plane" | "home" | null }[];
  focus: { lat: number; lng: number } | null;
  focusKey: string;
  /** Day routes. When set, these are drawn as well as any single trip line. */
  strokes?: MapStroke[];
}
