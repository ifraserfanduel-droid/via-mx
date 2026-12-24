import assert from "node:assert/strict";
import { test } from "node:test";

import { sortTrips, tripStatus } from "./map-groups.ts";

const TODAY = "2026-12-24";

test("a trip is planned, on now or done by its dates", () => {
  assert.equal(tripStatus({}, TODAY), "planning");
  assert.equal(tripStatus({ startDate: "2027-01-02", endDate: "2027-01-05" }, TODAY), "planning");
  assert.equal(tripStatus({ startDate: "2026-12-20", endDate: TODAY }, TODAY), "now");
  assert.equal(tripStatus({ startDate: "2026-12-20", endDate: "2026-12-23" }, TODAY), "done");
  assert.equal(tripStatus({ startDate: "2026-12-01" }, TODAY), "done");
});

test("the current trip comes first and the latest finished trip leads the done ones", () => {
  const trips = [
    { id: "old", startDate: "2025-01-01", endDate: "2025-01-03" },
    { id: "undated" },
    { id: "recent", startDate: "2026-06-01", endDate: "2026-06-03" },
    { id: "soon", startDate: "2027-01-02", endDate: "2027-01-05" },
    { id: "now", startDate: "2026-12-23", endDate: "2026-12-26" },
  ];
  assert.deepEqual(sortTrips(trips, TODAY).map((trip) => trip.id), ["now", "soon", "undated", "recent", "old"]);
});
