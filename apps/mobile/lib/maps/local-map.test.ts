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

test("the open map stays open, including someone else's public map", () => {
  assert.equal(pickMapId(maps, "gla", null, "edi", TODAY), "gla");
  assert.equal(pickMapId(maps, "rom", null, null, TODAY), "rom");
  assert.equal(pickMapId(maps, "theirs", null, null, TODAY), "theirs");
});

test("with no map open, your last city opens, or else your next trip", () => {
  const done = { ...rome, id: "done", startDate: "2026-05-01", endDate: "2026-05-04" };
  assert.equal(pickMapId(maps, null, null, "gla", TODAY), "gla");
  assert.equal(pickMapId([done, rome], null, null, null, TODAY), "rom");
  assert.equal(pickMapId([], null, null, null, TODAY), null);
});

test("a map made from your position stores only an approximate centre", () => {
  assert.deepEqual(coarsePoint({ lat: 55.95123, lng: -3.18876, city: "Edinburgh" }), { lat: 56, lng: -3.2 });
});
