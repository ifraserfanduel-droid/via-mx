import assert from "node:assert/strict";
import { test } from "node:test";

import { coarsePoint, ownMapsFilter, pickLocalMapId, pickMapId } from "./local-map.ts";

const edinburgh = { id: "edi", kind: "hometown" as const, title: "Edinburgh", destination: null, centerLat: 55.95, centerLng: -3.19 };
const glasgow = { id: "gla", kind: "hometown" as const, title: "Glasgow", destination: "Glasgow", centerLat: 0, centerLng: 0 };
const rome = { id: "rom", kind: "trip" as const, title: "Rome", destination: "Rome", centerLat: 41.9, centerLng: 12.5 };
const TODAY = "2026-12-24";
const maps = [edinburgh, glasgow, rome];

test("the map list is limited to owned and shared maps", () => {
  assert.equal(ownMapsFilter("me", []), "owner_id.eq.me");
  assert.equal(ownMapsFilter("me", ["a", "b"]), "owner_id.eq.me,id.in.(a,b)");
});

test("local opens the map for where you are, by distance then by city name", () => {
  assert.equal(pickLocalMapId(maps, { lat: 55.94, lng: -3.2, city: "Leith" }, "gla"), "edi");
  assert.equal(pickLocalMapId(maps, { lat: 55.86, lng: -4.25, city: "glasgow" }, null), "gla");
});

test("local falls back to the last one used, then the first", () => {
  assert.equal(pickLocalMapId(maps, null, "gla"), "gla");
  assert.equal(pickLocalMapId(maps, { lat: 48.85, lng: 2.35, city: "Paris" }, null), "edi");
  assert.equal(pickLocalMapId([rome], null, "rom"), null);
});

test("a map you picked stays open", () => {
  assert.equal(pickMapId(maps, "local", "gla", null, null, TODAY), "gla");
  assert.equal(pickMapId(maps, "trips", "rom", null, null, TODAY), "rom");
});

test("switching view moves to a map of that kind", () => {
  assert.equal(pickMapId(maps, "trips", "edi", null, null, TODAY), "rom");
  assert.equal(pickMapId(maps, "local", "rom", null, "gla", TODAY), "gla");
  assert.equal(pickMapId([edinburgh], "trips", "edi", null, null, TODAY), null);
});

test("trips opens the next trip before a finished one", () => {
  const done = { ...rome, id: "done", startDate: "2026-05-01", endDate: "2026-05-04" };
  assert.equal(pickMapId([done, rome], "trips", null, null, null, TODAY), "rom");
});

test("someone else's public map stays open while you look at it", () => {
  assert.equal(pickMapId(maps, "trips", "theirs", null, null, TODAY), "theirs");
  assert.equal(pickMapId(maps, "discover", "theirs", null, null, TODAY), null);
});

test("a map made from your position stores only an approximate centre", () => {
  assert.deepEqual(coarsePoint({ lat: 55.95123, lng: -3.18876, city: "Edinburgh" }), { lat: 56, lng: -3.2 });
});
