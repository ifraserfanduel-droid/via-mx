import { kmBetween } from "@via-mx/shared/domain/filing";

export interface Point {
  lat: number;
  lng: number;
}

interface VisibleMap {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/** What the map's location button offers: nothing while you can see yourself, or the way back to you. */
export type WayBack = { kind: "find" } | { kind: "away"; turn: number; distance: string } | null;

const TURN_STEP = 5;

/** The shortest way round the globe, so a map across the date line still points the right way. */
function lngBetween(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

export function distanceLabel(km: number): string {
  if (km < 0.975) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  if (km < 10) return `${Number(km.toFixed(1))} km`;
  return `${Math.round(km).toLocaleString("en-GB")} km`;
}

/**
 * Where you are from the middle of the map. `covered` is how much of the map's height is hidden
 * behind the header and the sheet, as fractions, and `heading` is how far the map has been turned.
 */
export function wayBack(
  me: Point,
  map: VisibleMap,
  { top = 0, bottom = 0 }: { top?: number; bottom?: number } = {},
  heading = 0,
): WayBack {
  const east = lngBetween(map.longitude, me.lng);
  const north = me.lat - map.latitude;
  const across = 0.5 + east / map.longitudeDelta;
  const down = 0.5 - north / map.latitudeDelta;
  if (across >= 0 && across <= 1 && down >= top && down <= 1 - bottom) return null;

  const bearing = (Math.atan2(east * Math.cos((map.latitude * Math.PI) / 180), north) * 180) / Math.PI;
  const turn = (Math.round((bearing - heading) / TURN_STEP) * TURN_STEP + 720) % 360;
  return { kind: "away", turn, distance: distanceLabel(kmBetween({ lat: map.latitude, lng: map.longitude }, me)) };
}

export function sameWayBack(a: WayBack, b: WayBack): boolean {
  if (a?.kind !== "away" || b?.kind !== "away") return a?.kind === b?.kind;
  return a.turn === b.turn && a.distance === b.distance;
}
