import type { ItineraryStopRecord, PlaceRecord, TripDayRecord } from "@/lib/domain/types";
import type { MapRoute } from "@/lib/trips/route";

import { dayStyle } from "@/lib/plan/colors";

export interface StopBadge {
  n: number;
  color: string;
}

export function planMapRoute(input: {
  days: TripDayRecord[];
  stops: ItineraryStopRecord[];
  places: PlaceRecord[];
  activeDayId: string;
  lines?: Record<string, { lat: number; lng: number }[]>;
}): { route: MapRoute; badges: Record<string, StopBadge> } {
  const days = [...input.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const visible = input.activeDayId === "all" ? days : days.filter((day) => day.id === input.activeDayId);
  const places = new Map(input.places.map((place) => [place.id, place]));
  const badges: Record<string, StopBadge> = {};
  const strokes: NonNullable<MapRoute["strokes"]> = [];
  const line: { lat: number; lng: number }[] = [];

  for (const day of visible) {
    const index = days.findIndex((item) => item.id === day.id);
    const style = dayStyle(Math.max(0, index));
    const stops = input.stops
      .filter((stop) => stop.dayId === day.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const points: { lat: number; lng: number }[] = [];
    if (day.baseLat != null && day.baseLng != null) points.push({ lat: day.baseLat, lng: day.baseLng });
    stops.forEach((stop, stopIndex) => {
      const place = places.get(stop.placeId);
      if (!place) return;
      points.push({ lat: place.lat, lng: place.lng });
      if (!badges[place.id] || input.activeDayId !== "all") {
        badges[place.id] = { n: stopIndex + 1, color: style.color };
      }
    });
    if (points.length >= 2) {
      strokes.push({
        key: day.id,
        points,
        color: style.color,
        dashed: input.activeDayId === "all" ? style.dashed : false,
        dasharray: style.dasharray,
      });
      line.push(...points);
    }
  }

  return {
    badges,
    route: {
      line,
      strokes,
      markers: [],
      focus: null,
      focusKey: `plan:${input.activeDayId}:${strokes.map((stroke) => stroke.points.length).join(".")}`,
    },
  };
}
