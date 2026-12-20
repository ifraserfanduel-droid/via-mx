import type { HoursStatus } from "@via-mx/shared/domain/types";

export interface OpeningPeriod {
  day: number;
  openMin: number;
  closeMin: number;
}

export interface HoursTable {
  known: boolean;
  periods: OpeningPeriod[];
  unknownDays: number[];
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function toMinutes(hourText: string, minuteText: string | undefined, meridiem: string | undefined): number | null {
  let hour = Number(hourText);
  const minute = minuteText ? Number(minuteText) : 0;
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute > 59) return null;
  const mark = meridiem?.toUpperCase();
  if (mark === "PM" && hour < 12) hour += 12;
  if (mark === "AM" && hour === 12) hour = 0;
  if (!mark && hour > 23) return null;
  if (hour > 23) return null;
  return hour * 60 + minute;
}

function weekdayIndex(date: string): number | null {
  const parsed = Date.parse(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).getUTCDay();
}

function weekdayName(date: string): string | null {
  const index = weekdayIndex(date);
  if (index == null) return null;
  return DAY_NAMES[index] ?? null;
}

export function parseWeekdayHours(lines: string[] | null | undefined): HoursTable {
  if (!lines || lines.length === 0) return { known: false, periods: [], unknownDays: [] };
  const periods: OpeningPeriod[] = [];
  const unknownDays: number[] = [];
  let parsedDays = 0;
  for (const line of lines) {
    const match = line.match(/^([A-Za-z]+)\s*:\s*(.+)$/);
    if (!match) continue;
    const day = DAY_NAMES.indexOf(match[1].toLowerCase());
    if (day < 0) continue;
    parsedDays += 1;
    const rest = match[2].trim();
    if (/closed/i.test(rest)) continue;
    if (/24\s*hours/i.test(rest)) {
      periods.push({ day, openMin: 0, closeMin: 24 * 60 });
      continue;
    }
    const ranges = rest.split(/,/);
    let read = 0;
    for (const range of ranges) {
      const times = range.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
      if (!times) continue;
      const open = toMinutes(times[1], times[2], times[3] || times[6]);
      const close = toMinutes(times[4], times[5], times[6] || times[3]);
      if (open == null || close == null) continue;
      periods.push({ day, openMin: open, closeMin: close <= open ? close + 24 * 60 : close });
      read += 1;
    }
    if (read === 0) unknownDays.push(day);
  }
  if (parsedDays === 0) return { known: false, periods: [], unknownDays: [] };
  return { known: true, periods, unknownDays };
}

export function minutesFromClock(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;
  return toMinutes(match[1], match[2], match[3]);
}

export function clockFromMinutes(minutes: number): string {
  const wrapped = ((Math.round(minutes) % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function hoursAt(table: HoursTable, date: string | null, minute: number | null): HoursStatus {
  if (!table.known || !date) return "unknown";
  const day = weekdayIndex(date);
  if (day == null) return "unknown";
  if (table.unknownDays.includes(day)) return "unknown";
  const dayPeriods = table.periods.filter((period) => period.day === day);
  if (dayPeriods.length === 0) return "closed";
  if (minute == null) return "open";
  const open = dayPeriods.some((period) => minute >= period.openMin && minute < period.closeMin);
  return open ? "open" : "closed";
}

export function hoursWarning(status: HoursStatus, date: string | null, minute: number | null): string | null {
  if (status === "unknown") return "Hours unknown";
  if (status !== "closed") return null;
  const name = date ? weekdayName(date) : null;
  if (minute == null) return name ? `Closed on ${name}` : "Closed that day";
  return name ? `Closed on ${name} at ${clockFromMinutes(minute)}` : `Closed at ${clockFromMinutes(minute)}`;
}