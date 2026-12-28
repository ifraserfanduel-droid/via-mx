import assert from "node:assert/strict";
import { test } from "node:test";

import { localHours } from "./local-hours";

const week = ["Monday: Closed", "Tuesday: 12:00 – 10:00 PM", "Friday: Closed"];

test("today is the day where the place is, not where the server is", () => {
  const now = new Date("2026-12-28T23:30:00Z");
  assert.deepEqual(localHours(week, 0, now), { hoursToday: "Closed", localTime: "Monday 2026-12-28 23:30" });
  assert.deepEqual(localHours(week, 60, now), { hoursToday: "12:00 – 10:00 PM", localTime: "Tuesday 2026-12-29 00:30" });
});

test("missing hours are reported as unknown, never guessed", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  assert.equal(localHours(week, 0, now).hoursToday, null);
  assert.equal(localHours(undefined, 0, now).hoursToday, null);
  assert.deepEqual(localHours(week, undefined, now), { hoursToday: null, localTime: null });
});
