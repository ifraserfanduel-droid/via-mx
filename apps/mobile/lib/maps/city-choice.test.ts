import assert from "node:assert/strict";
import test from "node:test";

import { findCityMap, fullCityName, regionOf } from "./city-choice.ts";

const england = { lat: 53.19, lng: -2.89 };
const pennsylvania = { lat: 39.85, lng: -75.36 };
const chester = {
  id: "uk",
  kind: "hometown" as const,
  title: "Chester",
  destination: "Chester",
  centerLat: england.lat,
  centerLng: england.lng,
};

test("another city with the same name gets its own map", () => {
  assert.equal(findCityMap([chester], "Chester", england)?.id, "uk");
  assert.equal(findCityMap([chester], "Chester", pennsylvania), undefined);
});

test("a name alone, or a map with no position, still matches", () => {
  assert.equal(findCityMap([chester], " chester ")?.id, "uk");
  assert.equal(findCityMap([{ ...chester, centerLat: 0, centerLng: 0 }], "Chester", england)?.id, "uk");
});

test("trips are never taken for a city map", () => {
  assert.equal(findCityMap([{ ...chester, kind: "trip" as const }], "Chester", england), undefined);
});

test("the region is kept beside the name", () => {
  assert.equal(fullCityName("Chester", "England, UK"), "Chester, England, UK");
  assert.equal(fullCityName("Singapore", ""), "Singapore");
  assert.equal(fullCityName("Chester", "x".repeat(90)), "Chester");
  assert.equal(regionOf({ title: "Chester", destination: "Chester, England, UK" }), "England, UK");
  assert.equal(regionOf({ title: "Chester", destination: "Chester" }), "");
});
