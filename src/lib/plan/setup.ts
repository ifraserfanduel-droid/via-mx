import { randomUUID } from "node:crypto";

import type { AtlasRepository } from "@/lib/domain/repository";
import { placesToPlan } from "@/lib/domain/trip-places";
import { DomainError } from "@/lib/domain/errors";
import type { MapRecord, PlanSettings, TripDayRecord } from "@/lib/domain/types";

import { baseForDate, dayIsOutside, expandDates, isIsoDate } from "@/lib/plan/dates";
import { blankDayFields } from "@/lib/plan/records";
import { normalizePlanSettings } from "@/lib/plan/settings";

export interface PlanBaseInput {
  date: string;
  name?: string | null;
  placeId?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface PlanSetupInput {
  startDate: string;
  endDate: string;
  bases?: PlanBaseInput[];
  settings?: PlanSettings;
}

export async function applyPlanSetup(
  repo: AtlasRepository,
  map: MapRecord,
  input: PlanSetupInput,
  writeMap?: (patch: { startDate: string; endDate: string; planSettings: PlanSettings; updatedAt: string }) => Promise<unknown>,
): Promise<{ created: number; outside: TripDayRecord[] }> {
  if (map.kind !== "trip") throw new DomainError("INVALID", "Plans belong to trip maps.");
  if (!isIsoDate(input.startDate) || !isIsoDate(input.endDate) || input.endDate < input.startDate) {
    throw new DomainError("INVALID", "Choose a start date and an end date, with the end on or after the start.");
  }
  const dates = expandDates(input.startDate, input.endDate);
  if (dates.length === 0) throw new DomainError("INVALID", "That date range is empty.");
  const settings = normalizePlanSettings({ ...map.planSettings, ...input.settings });
  const must = settings.mustSeePlaceIds ?? [];
  if (must.length > 0) {
    const places = await placesToPlan(repo, map);
    const known = new Set(places.map((place) => place.id));
    const missing = must.filter((id) => !known.has(id));
    if (missing.length > 0) throw new DomainError("INVALID", "Must-sees have to be places saved on this map.");
  }
  const mapPatch = {
    startDate: input.startDate,
    endDate: input.endDate,
    planSettings: settings,
    updatedAt: new Date().toISOString(),
  };
  if (writeMap) await writeMap(mapPatch);
  else await repo.patchMap(map.ownerId, map.id, mapPatch);
  const days = [...(await repo.daysForMap(map.id))];
  const used = new Set(days.map((day) => day.dayNumber));
  let created = 0;
  for (const [index, date] of dates.entries()) {
    const existing = days.find((day) => day.date === date);
    const supplied = input.bases?.find((base) => base.date === date);
    const fallback = baseForDate(date, map.tripBrief);
    const base = {
      baseName: cleanName(supplied?.name) ?? existing?.baseName ?? fallback.name,
      basePlaceId: supplied?.placeId ?? existing?.basePlaceId ?? fallback.placeId,
      baseLat: supplied?.lat ?? existing?.baseLat ?? fallback.lat,
      baseLng: supplied?.lng ?? existing?.baseLng ?? fallback.lng,
    };
    if (existing) {
      await repo.patchDay(existing.id, {
        ...base,
        dayStart: existing.dayStart ?? settings.dayStart ?? null,
        dayEnd: existing.dayEnd ?? settings.dayEnd ?? null,
      });
      continue;
    }
    let dayNumber = index + 1;
    while (used.has(dayNumber)) dayNumber += 1;
    used.add(dayNumber);
    await repo.insertDay({
      id: randomUUID(),
      mapId: map.id,
      dayNumber,
      date,
      title: `Day ${index + 1}`,
      notes: null,
      ...blankDayFields(),
      ...base,
      dayStart: settings.dayStart ?? null,
      dayEnd: settings.dayEnd ?? null,
    });
    created += 1;
  }
  const outside = (await repo.daysForMap(map.id)).filter((day) => dayIsOutside(day, input.startDate, input.endDate));
  return { created, outside };
}

function cleanName(value: string | null | undefined): string | null {
  const name = value?.trim() ?? "";
  return name ? name.slice(0, 80) : null;
}
