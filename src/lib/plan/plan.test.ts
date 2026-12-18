import assert from "node:assert/strict";
import test from "node:test";

import { dayStyle } from "@/lib/plan/colors";
import { choosePlanDay, expandDates, tripTodayIso } from "@/lib/plan/dates";
import { estimateLeg, legWarning } from "@/lib/plan/estimate";
import { hoursAt, parseWeekdayHours } from "@/lib/plan/hours";
import { decodePolyline } from "@/lib/plan/polyline";
import { scheduleDay } from "@/lib/plan/schedule";
import { normalizePlanSettings } from "@/lib/plan/settings";

test("expandDates covers each day and stops at 60", () => {
  assert.deepEqual(expandDates("2026-12-16", "2026-12-18"), ["2026-12-16", "2026-12-17", "2026-12-18"]);
  assert.equal(expandDates("2026-12-18", "2026-12-16").length, 0);
  assert.equal(expandDates("2026-01-01", "2026-06-01").length, 60);
});

test("trip today uses longitude, so Tulum is not UTC", () => {
  const evening = new Date("2026-12-16T03:30:00Z");
  assert.equal(tripTodayIso(-87.45, evening), "2026-12-15");
  assert.equal(tripTodayIso(0, evening), "2026-12-16");
});

test("Today picks the trip day, the next day, or the last day", () => {
  const days = [
    { id: "a", date: "2026-12-16", dayNumber: 1 },
    { id: "b", date: "2026-12-17", dayNumber: 2 },
  ];
  assert.equal(choosePlanDay(days, "2026-12-16").kind, "today");
  assert.equal(choosePlanDay(days, "2026-12-15").day?.id, "a");
  assert.equal(choosePlanDay(days, "2026-12-15").kind, "next");
  assert.equal(choosePlanDay(days, "2026-12-20").kind, "last");
  assert.equal(choosePlanDay([], "2026-12-16").kind, "empty");
});

test("weekday hours distinguish closed, open, and unknown", () => {
  const table = parseWeekdayHours([
    "Monday: Closed",
    "Wednesday: 9:00 AM – 5:00 PM",
    "Friday: Open 24 hours",
  ]);
  assert.equal(table.known, true);
  assert.equal(hoursAt(table, "2026-12-14", 12 * 60), "closed");
  assert.equal(hoursAt(table, "2026-12-16", 8 * 60), "closed");
  assert.equal(hoursAt(table, "2026-12-16", 10 * 60), "open");
  assert.equal(hoursAt(table, "2026-12-18", 23 * 60), "open");
  assert.equal(parseWeekdayHours([]).known, false);
  assert.equal(parseWeekdayHours(["sometime soon"]).known, false);
  assert.equal(hoursAt(parseWeekdayHours(["Wednesday: by appointment"]), "2026-12-16", 12 * 60), "unknown");
});

test("schedule keeps a labelled time and adds travel", () => {
  const scheduled = scheduleDay({
    date: "2026-12-16",
    dayStart: "09:00",
    transport: "walk_taxi",
    base: { lat: 20.211, lng: -87.465 },
    stops: [
      {
        id: "coffee",
        lat: 20.212,
        lng: -87.464,
        weekdayHours: ["Wednesday: 8:00 AM – 4:00 PM"],
        timeLabel: "09:30",
        durationMin: 40,
      },
      {
        id: "lunch",
        lat: 20.22,
        lng: -87.45,
        weekdayHours: ["Wednesday: Closed"],
        timeLabel: null,
        durationMin: 60,
      },
    ],
  });
  assert.equal(scheduled[0]?.plannedStart, "09:30");
  assert.equal(scheduled[0]?.hoursStatus, "open");
  assert.equal(scheduled[1]?.hoursStatus, "closed");
  assert.match(scheduled[1]?.warning ?? "", /Closed on Wednesday/);
  assert.ok((scheduled[0]?.travelFromPrevMin ?? 0) >= 1);
});

test("a short hop is a walk and a long hop is flagged", () => {
  const near = estimateLeg({ lat: 20.211, lng: -87.465 }, { lat: 20.214, lng: -87.462 }, "walk_taxi");
  assert.equal(near.mode, "walking");
  assert.equal(near.estimated, true);
  const far = estimateLeg({ lat: 20.211, lng: -87.465 }, { lat: 20.4, lng: -87.2 }, "walk_taxi");
  assert.equal(far.mode, "driving");
  assert.ok(legWarning(50, "walking"));
  assert.equal(legWarning(10, "walking"), null);
  assert.equal(estimateLeg({ lat: 0, lng: 0 }, { lat: 0.01, lng: 0.01 }, "bike").mode, "cycling");
});

test("day colours repeat with a different dash after five days", () => {
  assert.equal(dayStyle(0).dashed, false);
  assert.equal(dayStyle(1).dashed, true);
  assert.equal(dayStyle(0).color, dayStyle(5).color);
  assert.notEqual(dayStyle(1).dasharray, dayStyle(6).dasharray);
});

test("plan settings drop unknown values", () => {
  const settings = normalizePlanSettings({
    pace: "Packed",
    budget: "nope",
    transport: "bike",
    dayStart: "08:30:00",
    mustSeePlaceIds: ["a", 2],
  });
  assert.equal(settings.pace, "Packed");
  assert.equal(settings.budget, undefined);
  assert.equal(settings.transport, "bike");
  assert.equal(settings.dayStart, "08:30");
  assert.deepEqual(settings.mustSeePlaceIds, ["a"]);
});

test("polyline decode round trip of a known path", () => {
  const points = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
  assert.equal(points.length, 3);
  assert.ok(Math.abs(points[0].lat - 38.5) < 0.01);
  assert.ok(Math.abs(points[0].lng - -120.2) < 0.01);
  assert.ok(Math.abs(points[2].lat - 43.252) < 0.01);
  assert.ok(Math.abs(points[2].lng - -126.453) < 0.01);
});
