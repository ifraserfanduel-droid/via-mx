import assert from "node:assert/strict";
import { test } from "node:test";

import { everyPlace, placeBreakdown, nameCities, placeClusters } from "./saved-cities.ts";

const edinburgh = { id: "edi", kind: "hometown" as const, title: "Edinburgh", destination: "Edinburgh", centerLat: 55.95, centerLng: -3.19, tripBrief: {} };
const italy = {
  id: "ita", kind: "trip" as const, title: "Italy", destination: "Italy", centerLat: 43, centerLng: 12,
  tripBrief: { stops: [{ id: "1", name: "Rome", lat: 41.9, lng: 12.5 }] },
};
const maps = [edinburgh, italy];
const at = (mapId: string, lat: number, lng: number) => ({ mapId, lat, lng });

test("a place outside your home town adds its city, and home places do not", async () => {
  const points = [at("edi", 55.96, -3.2), at("edi", 55.86, -4.25), at("ita", 41.89, 12.49), at("ita", 41.91, 12.45)];
  const cities = await nameCities(placeClusters(maps, points), maps, async () => "Glasgow");
  assert.deepEqual(cities.map(({ name, count, mapId }) => ({ name, count, mapId })), [
    { name: "Rome", count: 2, mapId: "ita" },
    { name: "Glasgow", count: 1, mapId: "edi" },
  ]);
});

test("a city is listed once, and never when it has its own map", async () => {
  const clusters = placeClusters(maps, [at("ita", 45, 9), at("ita", 45.4, 9)]);
  assert.equal(clusters.length, 2);
  assert.equal((await nameCities(clusters, maps, async () => "Milan")).length, 1);
  assert.deepEqual(await nameCities(clusters, maps, async () => "edinburgh"), []);
});

test("a place whose city cannot be named is left out", async () => {
  assert.deepEqual(await nameCities(placeClusters(maps, [at("ita", 0.5, 0.5)]), maps, async () => null), []);
});

test("a city map without a centre keeps its own places", () => {
  assert.deepEqual(placeClusters([{ ...edinburgh, centerLat: 0, centerLng: 0 }], [at("edi", 55.95, -3.19)]), []);
});

test("a map's breakdown counts each place once and leaves out empty kinds", () => {
  const point = (...tags: string[]) => ({ mapId: "a", lat: 0, lng: 0, tags });
  assert.equal(placeBreakdown([point("restaurant", "bar"), point("restaurant"), point("pub"), point("museum")]), "2 restaurants, 1 bar, 1 other");
  assert.equal(placeBreakdown([point("museum")]), "");
  assert.equal(placeBreakdown([]), "");
});

test("a city's place used on a trip is not one more saved place, or a new city", () => {
  const points = [at("edi", 55.95, -3.19), { ...at("ita", 0, 0), linked: true }];
  assert.equal(everyPlace(points, new Set(["edi", "ita"])).length, 1);
  assert.deepEqual(placeClusters(maps, points), []);
});
