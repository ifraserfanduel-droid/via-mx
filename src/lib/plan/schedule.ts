import type { HoursStatus, PlanTransport, PlanTravelMode } from "@/lib/domain/types";

import { clockFromMinutes, hoursAt, hoursWarning, minutesFromClock, parseWeekdayHours } from "@/lib/plan/hours";
import { estimateLeg, legWarning } from "@/lib/plan/estimate";

export interface ScheduleStopInput {
  id: string;
  lat: number;
  lng: number;
  weekdayHours: string[];
  timeLabel: string | null;
  durationMin: number | null;
}

export interface ScheduleLeg {
  minutes: number;
  mode: PlanTravelMode;
  estimated: boolean;
  meters: number;
}

export interface ScheduledStop {
  id: string;
  plannedStart: string;
  durationMin: number;
  travelFromPrevMin: number;
  travelMode: PlanTravelMode;
  estimated: boolean;
  hoursStatus: HoursStatus;
  warning: string | null;
  legWarning: string | null;
}

function defaultDuration(label: string | null): number {
  const text = (label ?? "").toLowerCase();
  if (text.includes("coffee") || text.includes("breakfast")) return 40;
  if (text.includes("lunch") || text.includes("dinner")) return 75;
  return 60;
}

export function scheduleDay(input: {
  date: string | null;
  dayStart: string;
  transport: PlanTransport;
  base: { lat: number; lng: number } | null;
  stops: ScheduleStopInput[];
  /** Travel already fetched, in stop order, including the hop from the base when there is one. */
  knownLegs?: Array<ScheduleLeg | null>;
}): ScheduledStop[] {
  let cursor = minutesFromClock(input.dayStart) ?? 8 * 60;
  let previous = input.base;
  const scheduled: ScheduledStop[] = [];
  input.stops.forEach((stop, index) => {
    const known = input.knownLegs?.[index] ?? null;
    const fresh = previous ? estimateLeg(previous, stop, input.transport) : null;
    const leg = known ?? fresh;
    const travel = leg?.minutes ?? 0;
    const labeled = minutesFromClock(stop.timeLabel);
    const start = labeled ?? cursor + travel;
    const duration = stop.durationMin ?? defaultDuration(stop.timeLabel);
    const table = parseWeekdayHours(stop.weekdayHours);
    const hoursStatus = hoursAt(table, input.date, start);
    scheduled.push({
      id: stop.id,
      plannedStart: clockFromMinutes(start),
      durationMin: duration,
      travelFromPrevMin: travel,
      travelMode: leg?.mode ?? "walking",
      estimated: leg ? leg.estimated : true,
      hoursStatus,
      warning: hoursWarning(hoursStatus, input.date, start),
      legWarning: leg ? legWarning(travel, leg.mode) : null,
    });
    cursor = start + duration;
    previous = { lat: stop.lat, lng: stop.lng };
  });
  return scheduled;
}
