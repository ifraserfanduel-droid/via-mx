import assert from "node:assert/strict";
import { test } from "node:test";

import { citiesFromTrips, sortTrips, tripStatus } from "./map-groups.ts";

const TODAY = "2026-12-24";
const map = (id: string, kind: "hometown" | "trip", title: string, extra: object = {}) => ({
  id, kind, title, destination: title, startDate: null, endDate: null, tripBrief: {}, ...extra,
});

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

test("trip stops are listed as cities unless they have their own map", () => {
  const maps = [
    map("edi", "hometown", "Edinburgh"),
    map("ita", "trip", "Italy", { tripBrief: { stops: [{ id: "1", name: "Rome" }, { id: "2", name: "Florence" }] } }),
    map("rom", "trip", "rome"),
    map("sco", "trip", "Hogmanay", { destination: " edinburgh " }),
  ];
  assert.deepEqual(citiesFromTrips(maps), [
    { name: "Rome", mapId: "ita", tripTitle: "Italy" },
    { name: "Florence", mapId: "ita", tripTitle: "Italy" },
  ]);
});
