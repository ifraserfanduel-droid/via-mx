import { DomainError } from "@via-mx/shared/domain/errors";
import { nowIso } from "@via-mx/shared/domain/text";
import type { AtlasSnapshot, ClientMap, TripDayRecord } from "@via-mx/shared/domain/types";
import { baseForDate, expandDates, isIsoDate } from "@via-mx/shared/plan/dates";
import * as Crypto from "expo-crypto";

import { loadAtlasSnapshot } from "@/lib/atlas/load-atlas";
import { insertDay, patchDay, patchMap } from "@/lib/atlas/writes";

export async function setupTripPlan(ownerId: string, map: ClientMap, startDate: string, endDate: string): Promise<AtlasSnapshot> {
  if (map.kind !== "trip") throw new DomainError("INVALID", "Plans belong to trip maps.");
  if (!isIsoDate(startDate) || !isIsoDate(endDate) || endDate < startDate) {
    throw new DomainError("INVALID", "Choose a start date and an end date, with the end on or after the start.");
  }
  const dates = expandDates(startDate, endDate);
  if (dates.length === 0) throw new DomainError("INVALID", "That date range is empty.");

  await patchMap(ownerId, map.id, {
    startDate,
    endDate,
    updatedAt: nowIso(),
  });

  const snapshot = await loadAtlasSnapshot(map.id);
  const days = [...snapshot.days];
  const used = new Set(days.map((day) => day.dayNumber));
  let created = 0;

  for (const [index, date] of dates.entries()) {
    const existing = days.find((day) => day.date === date);
    const fallback = baseForDate(date, map.tripBrief);
    const base = {
      baseName: existing?.baseName ?? fallback.name,
      basePlaceId: existing?.basePlaceId ?? fallback.placeId,
      baseLat: existing?.baseLat ?? fallback.lat,
      baseLng: existing?.baseLng ?? fallback.lng,
    };
    if (existing) {
      await patchDay(existing.id, {
        ...existing,
        baseName: base.baseName,
        basePlaceId: base.basePlaceId,
        baseLat: base.baseLat,
        baseLng: base.baseLng,
      });
      continue;
    }
    let dayNumber = index + 1;
    while (used.has(dayNumber)) dayNumber += 1;
    used.add(dayNumber);
    const day: TripDayRecord = {
      id: Crypto.randomUUID(),
      mapId: map.id,
      dayNumber,
      date,
      title: `Day ${index + 1}`,
      notes: null,
      baseName: base.baseName,
      basePlaceId: base.basePlaceId,
      baseLat: base.baseLat,
      baseLng: base.baseLng,
      dayStart: null,
      dayEnd: null,
    };
    await insertDay(day);
    created += 1;
  }

  void created;
  return loadAtlasSnapshot(map.id);
}