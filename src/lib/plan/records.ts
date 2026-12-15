import type {
  HoursStatus,
  ItineraryStopRecord,
  PlanTravelMode,
  PlaceRecord,
  StopOrigin,
  StopSlot,
  TripDayRecord,
} from "@/lib/domain/types";

import { normalizePlanSettings } from "@/lib/plan/settings";

const SLOTS: StopSlot[] = ["breakfast", "coffee", "morning", "lunch", "afternoon", "dinner", "evening"];
const MODES: PlanTravelMode[] = ["walking", "driving", "transit", "cycling"];
const ORIGINS: StopOrigin[] = ["manual", "generated", "swapped", "mcp"];
const HOURS: HoursStatus[] = ["open", "closed", "unknown"];

export function readPlanSettings(value: unknown) {
  return normalizePlanSettings(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function clock(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : null;
}

function coord(value: unknown, max: number): number | null {
  return typeof value === "number" && value >= -max && value <= max ? value : null;
}

export function normalizeDay(day: TripDayRecord): TripDayRecord {
  return {
    ...day,
    baseName: day.baseName ?? null,
    basePlaceId: day.basePlaceId ?? null,
    baseLat: day.baseLat ?? null,
    baseLng: day.baseLng ?? null,
    dayStart: day.dayStart ?? null,
    dayEnd: day.dayEnd ?? null,
  };
}

export function dayFromParts(row: {
  base_name?: unknown;
  base_place_id?: unknown;
  base_lat?: unknown;
  base_lng?: unknown;
  day_start?: unknown;
  day_end?: unknown;
}): Pick<TripDayRecord, "baseName" | "basePlaceId" | "baseLat" | "baseLng" | "dayStart" | "dayEnd"> {
  return {
    baseName: text(row.base_name),
    basePlaceId: text(row.base_place_id),
    baseLat: coord(row.base_lat, 90),
    baseLng: coord(row.base_lng, 180),
    dayStart: clock(row.day_start),
    dayEnd: clock(row.day_end),
  };
}

export function blankDayFields(): Pick<TripDayRecord, "baseName" | "basePlaceId" | "baseLat" | "baseLng" | "dayStart" | "dayEnd"> {
  return { baseName: null, basePlaceId: null, baseLat: null, baseLng: null, dayStart: null, dayEnd: null };
}

export function normalizeStop(stop: ItineraryStopRecord): ItineraryStopRecord {
  const duration = typeof stop.durationMin === "number" ? Math.round(stop.durationMin) : null;
  return {
    ...blankStopFields(),
    ...stop,
    locked: stop.locked === true,
    durationMin: duration != null && duration >= 5 && duration <= 720 ? duration : null,
    slot: SLOTS.includes(stop.slot as StopSlot) ? (stop.slot as StopSlot) : null,
    plannedStart: clock(stop.plannedStart),
    travelFromPrevMin:
      typeof stop.travelFromPrevMin === "number" && stop.travelFromPrevMin >= 0 ? Math.round(stop.travelFromPrevMin) : null,
    travelMode: MODES.includes(stop.travelMode as PlanTravelMode) ? (stop.travelMode as PlanTravelMode) : null,
    source: ORIGINS.includes(stop.source) ? stop.source : "manual",
    hoursStatus: HOURS.includes(stop.hoursStatus as HoursStatus) ? (stop.hoursStatus as HoursStatus) : null,
  };
}

export function blankStopFields(): Pick<
  ItineraryStopRecord,
  "locked" | "durationMin" | "slot" | "plannedStart" | "travelFromPrevMin" | "travelMode" | "source" | "hoursStatus"
> {
  return {
    locked: false,
    durationMin: null,
    slot: null,
    plannedStart: null,
    travelFromPrevMin: null,
    travelMode: null,
    source: "manual",
    hoursStatus: null,
  };
}

export function stopFromParts(row: Record<string, unknown>): ReturnType<typeof blankStopFields> {
  return normalizeStop({
    id: "",
    dayId: "",
    placeId: "",
    sortOrder: 0,
    timeLabel: null,
    notes: null,
    locked: row.locked === true,
    durationMin: typeof row.duration_min === "number" ? row.duration_min : null,
    slot: text(row.slot) as StopSlot | null,
    plannedStart: text(row.planned_start),
    travelFromPrevMin: typeof row.travel_from_prev_min === "number" ? row.travel_from_prev_min : null,
    travelMode: text(row.travel_mode) as PlanTravelMode | null,
    source: (text(row.source) ?? "manual") as StopOrigin,
    hoursStatus: text(row.hours_status) as HoursStatus | null,
  });
}

export function blankPlaceHours(): Pick<PlaceRecord, "openingPeriods" | "hoursFetchedAt"> {
  return { openingPeriods: null, hoursFetchedAt: null };
}
