import { DomainError } from "@/lib/domain/errors";
import type { TravelMode } from "@/lib/domain/types";

export function googleDirectionsUrl(
  points: { lat: number; lng: number; name: string }[],
  mode: TravelMode,
): { url: string; truncated: boolean; stopCount: number } {
  if (points.length === 0) {
    throw new DomainError("EMPTY_DAY", "This day has no stops yet.");
  }
  if (points.length === 1) {
    const point = points[0];
    return {
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${point.lat},${point.lng}`)}`,
      truncated: false,
      stopCount: 1,
    };
  }

  const origin = points[0];
  const destination = points[points.length - 1];
  const middle = points.slice(1, -1);
  const waypoints = middle.slice(0, 9);
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: mode,
  });
  if (waypoints.length > 0) {
    params.set("waypoints", waypoints.map((point) => `${point.lat},${point.lng}`).join("|"));
  }
  return {
    url: `https://www.google.com/maps/dir/?${params.toString()}`,
    truncated: middle.length > waypoints.length,
    stopCount: points.length,
  };
}
