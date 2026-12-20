import { distanceMeters } from "@via-mx/shared/domain/text";
import type { PlanTransport, PlanTravelMode } from "@via-mx/shared/domain/types";

const WALK_METERS = 1500;

const METERS_PER_MINUTE: Record<PlanTravelMode, number> = {
  walking: 80,
  cycling: 250,
  driving: 500,
  transit: 330,
};

export function travelModeFor(meters: number, transport: PlanTransport): PlanTravelMode {
  if (transport === "bike") return "cycling";
  if (transport === "car") return "driving";
  return meters <= WALK_METERS ? "walking" : "driving";
}

export function estimateMinutes(meters: number, mode: PlanTravelMode): number {
  const speed = METERS_PER_MINUTE[mode] || METERS_PER_MINUTE.walking;
  return Math.max(1, Math.round(meters / speed));
}

export function estimateLeg(
  origin: { lat: number; lng: number },
  dest: { lat: number; lng: number },
  transport: PlanTransport,
): { meters: number; minutes: number; mode: PlanTravelMode; estimated: true } {
  const meters = Math.round(distanceMeters(origin, dest));
  const mode = travelModeFor(meters, transport);
  return { meters, minutes: estimateMinutes(meters, mode), mode, estimated: true };
}

export function legWarning(minutes: number, mode: PlanTravelMode): string | null {
  if (mode === "walking" && minutes > 30) return `${minutes} min on foot is a long walk`;
  if (minutes > 45) return `${minutes} min is a long leg`;
  return null;
}

export function modeLabel(mode: PlanTravelMode, estimated: boolean): string {
  const name = mode === "walking" ? "walk" : mode === "cycling" ? "bike" : mode === "transit" ? "transit" : "taxi";
  return estimated ? `${name} · estimate` : name;
}