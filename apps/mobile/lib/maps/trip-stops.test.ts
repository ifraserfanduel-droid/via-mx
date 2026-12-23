import assert from "node:assert/strict";
import { test } from "node:test";

import { tripStopNumbers } from "./trip-stops.ts";

const days = [{ id: "d2", dayNumber: 2 }, { id: "d1", dayNumber: 1 }];

test("stops are numbered straight through the days in visiting order", () => {
  const numbers = tripStopNumbers(days, [
    { dayId: "d2", placeId: "c", sortOrder: 0 },
    { dayId: "d1", placeId: "b", sortOrder: 2 },
    { dayId: "d1", placeId: "a", sortOrder: 1 },
  ]);
  assert.deepEqual([...numbers], [["a", 1], ["b", 2], ["c", 3]]);
});

test("a place visited again keeps its first number, and stops without a day are ignored", () => {
  const numbers = tripStopNumbers(days, [
    { dayId: "d1", placeId: "hotel", sortOrder: 0 },
    { dayId: "d2", placeId: "hotel", sortOrder: 0 },
    { dayId: "d2", placeId: "park", sortOrder: 1 },
    { dayId: "gone", placeId: "x", sortOrder: 0 },
  ]);
  assert.deepEqual([...numbers], [["hotel", 1], ["park", 2]]);
});
