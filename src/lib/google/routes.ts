import "server-only";

import type { PlanTravelMode } from "@/lib/domain/types";
import { placesApiKey } from "@/lib/env";

const GOOGLE_MODE: Record<PlanTravelMode, string> = {
  walking: "WALK",
  driving: "DRIVE",
  transit: "TRANSIT",
  cycling: "BICYCLE",
};

export interface GoogleLeg {
  durationS: number;
  distanceM: number;
  polyline: string | null;
}

export async function computeGoogleRoute(
  origin: { lat: number; lng: number },
  dest: { lat: number; lng: number },
  mode: PlanTravelMode,
): Promise<GoogleLeg | null> {
  const key = placesApiKey();
  if (!key) return null;
  const body: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
    destination: { location: { latLng: { latitude: dest.lat, longitude: dest.lng } } },
    travelMode: GOOGLE_MODE[mode],
    polylineQuality: "OVERVIEW",
  };
  if (mode === "driving") body.routingPreference = "TRAFFIC_UNAWARE";
  try {
    const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      routes?: { duration?: string; distanceMeters?: number; polyline?: { encodedPolyline?: string } }[];
    };
    const route = payload.routes?.[0];
    if (!route) return null;
    const seconds = Number(String(route.duration ?? "").replace(/s$/, ""));
    if (!Number.isFinite(seconds)) return null;
    return {
      durationS: Math.max(0, Math.round(seconds)),
      distanceM: Math.max(0, Math.round(route.distanceMeters ?? 0)),
      polyline: route.polyline?.encodedPolyline ?? null,
    };
  } catch {
    return null;
  }
}
