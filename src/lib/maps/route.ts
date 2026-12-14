import { DomainError } from "@/lib/domain/errors";
import { distanceMeters } from "@/lib/domain/text";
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

export function googlePlaceDirectionsUrl(
  place: { lat: number; lng: number; googlePlaceId: string | null },
  mode: TravelMode,
): string {
  const params = new URLSearchParams({
    api: "1",
    destination: `${place.lat},${place.lng}`,
    travelmode: mode,
  });
  if (place.googlePlaceId && !place.googlePlaceId.startsWith("demo:")) {
    params.set("destination_place_id", place.googlePlaceId);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function applePlaceDirectionsUrl(place: { lat: number; lng: number }, mode: TravelMode): string {
  const flag = mode === "walking" ? "w" : mode === "transit" ? "r" : "d";
  return `https://maps.apple.com/?daddr=${place.lat},${place.lng}&dirflg=${flag}`;
}

const WALKING_METERS = 1500;

export function defaultTravelMode(
  place: { lat: number; lng: number },
  origin: { lat: number; lng: number } | null,
): TravelMode {
  if (!origin) return "driving";
  return distanceMeters(origin, place) <= WALKING_METERS ? "walking" : "driving";
}

export function offerAppleMapsChoice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/i.test(ua);
  return iOS || safari;
}
