import "server-only";

import { randomUUID } from "node:crypto";

import type { AtlasRepository } from "@/lib/domain/repository";
import { placesToPlan } from "@/lib/domain/trip-places";
import type { MapRecord, PlanTravelMode, RouteLegRecord } from "@/lib/domain/types";
import { computeGoogleRoute } from "@/lib/google/routes";

import { estimateLeg } from "@/lib/plan/estimate";
import { pointKey } from "@/lib/plan/polyline";
import { scheduleDay } from "@/lib/plan/schedule";
import { normalizePlanSettings } from "@/lib/plan/settings";

const ESTIMATE_MS = 12 * 60 * 60 * 1000;
const GOOGLE_MS = 7 * 24 * 60 * 60 * 1000;

export async function refreshPlanLegs(repo: AtlasRepository, map: MapRecord, dayId?: string | null): Promise<void> {
  const settings = normalizePlanSettings(map.planSettings);
  const transport = settings.transport ?? "walk_taxi";
  const days = (await repo.daysForMap(map.id)).filter((day) => !dayId || day.id === dayId);
  const stops = await repo.stopsForMap(map.id);
  const places = await placesToPlan(repo, map);
  const placeById = new Map(places.map((place) => [place.id, place]));
  const cached = await repo.legsForMap(map.id);
  let googleDisabled = !process.env.GOOGLE_PLACES_API_KEY && !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  for (const day of days) {
    const ordered = stops.filter((stop) => stop.dayId === day.id).sort((a, b) => a.sortOrder - b.sortOrder);
    const points = ordered.flatMap((stop) => {
      const place = placeById.get(stop.placeId);
      return place ? [{ stop, place }] : [];
    });
    let previous: { id: string | null; lat: number; lng: number } | null =
      day.baseLat != null && day.baseLng != null ? { id: day.basePlaceId, lat: day.baseLat, lng: day.baseLng } : null;
    const known: Array<{ minutes: number; mode: PlanTravelMode; estimated: boolean; meters: number } | null> = [];
    for (const point of points) {
      if (!previous) {
        known.push(null);
        previous = { id: point.place.id, lat: point.place.lat, lng: point.place.lng };
        continue;
      }
      const mode = estimateLeg(previous, point.place, transport).mode;
      const originKey = pointKey(previous.id, previous.lat, previous.lng);
      const destKey = pointKey(point.place.id, point.place.lat, point.place.lng);
      const hit = cached.find(
        (leg) => leg.originKey === originKey && leg.destKey === destKey && leg.travelMode === mode && fresh(leg),
      );
      let leg = hit ?? null;
      if (!leg && !googleDisabled) {
        const google = await computeGoogleRoute(previous, point.place, mode);
        if (!google) googleDisabled = true;
        else {
          leg = {
            id: randomUUID(),
            mapId: map.id,
            originKey,
            destKey,
            travelMode: mode,
            durationS: google.durationS,
            distanceM: google.distanceM,
            polyline: google.polyline,
            source: "google",
            fetchedAt: new Date().toISOString(),
          };
          await writeLeg(repo, leg);
          cached.push(leg);
        }
      }
      if (!leg) {
        const estimate = estimateLeg(previous, point.place, transport);
        leg = {
          id: randomUUID(),
          mapId: map.id,
          originKey,
          destKey,
          travelMode: estimate.mode,
          durationS: estimate.minutes * 60,
          distanceM: estimate.meters,
          polyline: null,
          source: "estimate",
          fetchedAt: new Date().toISOString(),
        };
        await writeLeg(repo, leg);
        cached.push(leg);
      }
      known.push({
        minutes: Math.max(1, Math.round(leg.durationS / 60)),
        mode: leg.travelMode,
        estimated: leg.source === "estimate",
        meters: leg.distanceM,
      });
      previous = { id: point.place.id, lat: point.place.lat, lng: point.place.lng };
    }
    const scheduled = scheduleDay({
      date: day.date,
      dayStart: day.dayStart ?? settings.dayStart ?? "08:30",
      transport,
      base: day.baseLat != null && day.baseLng != null ? { lat: day.baseLat, lng: day.baseLng } : null,
      stops: points.map((point) => ({
        id: point.stop.id,
        lat: point.place.lat,
        lng: point.place.lng,
        weekdayHours: point.place.weekdayHours,
        timeLabel: point.stop.timeLabel,
        durationMin: point.stop.durationMin,
      })),
      knownLegs: known,
    });
    for (const item of scheduled) {
      await repo.patchStop(item.id, {
        plannedStart: item.plannedStart,
        travelFromPrevMin: item.travelFromPrevMin,
        travelMode: item.travelMode,
        hoursStatus: item.hoursStatus,
        durationMin: item.durationMin,
      });
    }
  }
}

function fresh(leg: RouteLegRecord): boolean {
  const age = Date.now() - Date.parse(leg.fetchedAt);
  if (!Number.isFinite(age)) return false;
  return leg.source === "google" ? age < GOOGLE_MS : age < ESTIMATE_MS;
}

async function writeLeg(repo: AtlasRepository, leg: RouteLegRecord): Promise<void> {
  try {
    // route_legs is select-only for members. The server writes the cache with the service role
    // after refreshLegs has already confirmed the caller can edit the map.
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const { createSupabaseRepository } = await import("@/lib/supabase/repository");
      await createSupabaseRepository(createAdminClient()).upsertLeg(leg);
      return;
    }
    await repo.upsertLeg(leg);
  } catch {
    // A database without the route_legs migration still returns the estimate on the stop.
  }
}
